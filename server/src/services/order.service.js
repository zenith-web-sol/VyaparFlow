import mongoose from 'mongoose';
import Business from '../models/Business.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { MOVEMENT_TYPES } from '../constants/stock.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { formatINR } from '../utils/money.js';
import { computeLine, sumLines } from '../utils/orderMath.js';

// Sales orders. Always scoped by user.business. Creating or cancelling an order
// touches stock, the stock ledger, the order and the customer balance, so it all
// happens in ONE transaction: either every part is saved, or none of it is.

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const POPULATE_CUSTOMER = ['customer', 'name company'];

// Staff must not see what things cost you (same rule as products).
function view(user, order) {
  const json = order.toJSON ? order.toJSON() : order;
  if (user.role !== ROLES.OWNER && json.items) {
    json.items = json.items.map(({ costPrice, ...rest }) => rest);
  }
  return json;
}

// Prices, names and tax rates come from OUR product records, read inside the
// transaction. Whatever the browser sent for prices is ignored (not even accepted).
async function buildLines(user, itemsInput, session) {
  const ids = itemsInput.map((item) => item.product);
  if (new Set(ids).size !== ids.length) {
    throw ApiError.badRequest('Each product can only appear once in an order', [{ field: 'items', message: 'Remove the duplicate product' }]);
  }
  const [products, business] = await Promise.all([
    Product.find({ _id: { $in: ids }, business: user.business }).select('name sku unit sellingPrice costPrice taxRate isActive').session(session).lean(),
    Business.findById(user.business).select('taxConfig').session(session).lean(),
  ]);
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const defaultRate = business?.taxConfig?.defaultRate ?? 0;

  const items = itemsInput.map((input) => {
    const product = byId.get(input.product);
    if (!product) throw ApiError.badRequest('One of the products was not found', [{ field: 'items', message: 'Product not found' }]);
    if (!product.isActive) throw ApiError.badRequest(`"${product.name}" is archived`, [{ field: 'items', message: `Remove "${product.name}" or restore it` }]);
    const taxRate = product.taxRate ?? defaultRate;
    return {
      product: product._id,
      name: product.name,
      sku: product.sku,
      unit: product.unit,
      quantity: input.quantity,
      unitPrice: product.sellingPrice,
      costPrice: product.costPrice ?? 0,
      taxRate,
      ...computeLine({ quantity: input.quantity, unitCost: product.sellingPrice, taxRate }),
    };
  });
  return { items, ...sumLines(items) };
}

export async function createOrder(user, input) {
  const customerId = input.customer || null;
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      const lines = await buildLines(user, input.items, session);
      const { total } = lines;
      const paid = input.payInFull ? total : (input.amountPaid ?? 0);

      if (paid > total) {
        throw ApiError.badRequest(`Amount paid (${formatINR(paid)}) is more than the order total (${formatINR(total)})`, [{ field: 'amountPaid', message: 'Cannot be more than the total' }]);
      }
      if (!customerId && paid !== total) {
        throw ApiError.badRequest('A walk-in customer must pay the full amount. Choose a customer to sell on credit.', [{ field: 'amountPaid', message: 'Pay in full, or choose a customer' }]);
      }
      if (paid > 0 && !input.paymentMethod) {
        throw ApiError.badRequest('Choose how the customer paid', [{ field: 'paymentMethod', message: 'Choose a payment method' }]);
      }
      const credit = total - paid; // goes on the customer's balance

      // 1. Take the stock out. The guard stock >= quantity is part of the update, so
      //    two orders at the same moment can never both take the last units.
      const movements = [];
      const sorted = [...lines.items].sort((a, b) => String(a.product).localeCompare(String(b.product)));
      for (const item of sorted) {
        const product = await Product.findOneAndUpdate(
          { _id: item.product, business: user.business, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { new: true, session }
        );
        if (!product) {
          const current = await Product.findOne({ _id: item.product, business: user.business }).select('stock').session(session).lean();
          throw ApiError.conflict(`Not enough stock for "${item.name}": you have ${current?.stock ?? 0}, the order needs ${item.quantity}`, [
            { field: 'items', message: `Only ${current?.stock ?? 0} of "${item.name}" in stock` },
          ]);
        }
        movements.push({ item, stockAfter: product.stock });
      }

      // 2. Put the unpaid part on the customer, unless that would pass their credit limit.
      if (customerId) {
        const customer = await Customer.findOneAndUpdate(
          {
            _id: customerId,
            business: user.business,
            isActive: true,
            $expr: { $or: [{ $eq: [{ $ifNull: ['$creditLimit', null] }, null] }, { $lte: [{ $add: ['$balance', credit] }, '$creditLimit'] }] },
          },
          { $inc: { balance: credit } },
          { new: true, session }
        );
        if (!customer) {
          const current = await Customer.findOne({ _id: customerId, business: user.business }).select('name isActive balance creditLimit').session(session).lean();
          if (!current) throw ApiError.badRequest('Choose one of your own customers', [{ field: 'customer', message: 'Customer not found' }]);
          if (!current.isActive) throw ApiError.badRequest('This customer is archived', [{ field: 'customer', message: 'Restore the customer first' }]);
          throw ApiError.conflict(
            `This sale would take ${current.name} to ${formatINR(current.balance + credit)} owed, above their credit limit of ${formatINR(current.creditLimit)}. Take more payment or raise the limit.`,
            [{ field: 'amountPaid', message: 'Over the credit limit' }]
          );
        }
      }

      // 3. The order and its number. The counter moves in the same transaction.
      const business = await Business.findByIdAndUpdate(user.business, { $inc: { invoiceCounter: 1 } }, { new: true, session });
      const number = `${business.invoicePrefix}-${String(business.invoiceCounter).padStart(6, '0')}`;
      [order] = await Order.create(
        [
          {
            business: user.business,
            number,
            customer: customerId,
            items: lines.items,
            subtotal: lines.subtotal,
            taxTotal: lines.taxTotal,
            total,
            amountPaid: paid,
            paymentMethod: paid > 0 ? input.paymentMethod : undefined,
            notes: input.notes || undefined,
            createdBy: user.id,
          },
        ],
        { session }
      );

      // 4. The stock ledger.
      await StockMovement.create(
        movements.map(({ item, stockAfter }) => ({
          business: user.business,
          product: item.product,
          type: MOVEMENT_TYPES.SALE,
          quantityChange: -item.quantity,
          stockAfter,
          note: number,
          order: order._id,
          createdBy: user.id,
        })),
        { session, ordered: true }
      );
    });
    await order.populate(...POPULATE_CUSTOMER);
    return view(user, order);
  } finally {
    await session.endSession();
  }
}

// Owner-only (route). Undoes the sale: stock returns, and the unpaid part comes
// off the customer's balance. Money paid at the counter is NOT refunded by the
// system; hand it back yourself.
export async function cancelOrder(user, id) {
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      order = await Order.findOneAndUpdate(
        { _id: id, business: user.business, status: 'completed' },
        { $set: { status: 'cancelled', cancelledAt: new Date(), cancelledBy: user.id } },
        { new: true, session }
      );
      if (!order) {
        const existing = await Order.findOne({ _id: id, business: user.business }).select('status number').session(session).lean();
        if (!existing) throw ApiError.notFound('Order not found');
        throw ApiError.conflict(`${existing.number} is already ${existing.status}`);
      }

      const credit = order.total - order.amountPaid;
      if (order.customer && credit > 0) {
        const customer = await Customer.findOneAndUpdate(
          { _id: order.customer, business: user.business, balance: { $gte: credit } },
          { $inc: { balance: -credit } },
          { session }
        );
        if (!customer) {
          throw ApiError.conflict(
            `${order.number} cannot be cancelled: ${formatINR(credit)} of it was sold on credit, but the customer has since paid some of it off, so their balance is lower than that.`
          );
        }
      }

      const movements = [];
      for (const item of order.items) {
        const product = await Product.findOneAndUpdate({ _id: item.product, business: user.business }, { $inc: { stock: item.quantity } }, { new: true, session });
        if (!product) continue; // product was removed from the database; nothing to restock
        movements.push({
          business: user.business,
          product: product._id,
          type: MOVEMENT_TYPES.SALE_CANCEL,
          quantityChange: item.quantity,
          stockAfter: product.stock,
          note: order.number,
          order: order._id,
          createdBy: user.id,
        });
      }
      if (movements.length) await StockMovement.create(movements, { session, ordered: true });
    });
    await order.populate(...POPULATE_CUSTOMER);
    return view(user, order);
  } finally {
    await session.endSession();
  }
}

export async function getOrder(user, id) {
  const order = await Order.findOne({ _id: id, business: user.business }).populate(...POPULATE_CUSTOMER);
  if (!order) throw ApiError.notFound('Order not found');
  return view(user, order);
}

export async function listOrders(user, { page, limit, status, customer, search, from, to }) {
  const filter = { business: user.business };
  if (status) filter.status = status;
  if (customer) filter.customer = customer;
  if (search) filter.number = new RegExp(escapeRegex(search), 'i');
  if (from || to) {
    // Dates are whole days in UTC; the client sends YYYY-MM-DD.
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00Z`);
    if (to) filter.createdAt.$lt = new Date(new Date(`${to}T00:00:00Z`).getTime() + 86_400_000);
  }
  const [rows, total] = await Promise.all([
    Order.find(filter)
      .select('-items')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(...POPULATE_CUSTOMER),
    Order.countDocuments(filter),
  ]);
  return {
    items: rows.map((row) => row.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
