import mongoose from 'mongoose';
import Business from '../models/Business.js';
import Product from '../models/Product.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
import { MAX_STOCK, MOVEMENT_TYPES } from '../constants/stock.js';
import { ApiError } from '../utils/ApiError.js';
import { computeLine, sumLines } from '../utils/orderMath.js';

// Purchase orders are owner-only (routes) and always scoped by user.business.

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const POPULATE_SUPPLIER = ['supplier', 'name company'];

async function assertSupplier(user, supplierId) {
  const supplier = await Supplier.findOne({ _id: supplierId, business: user.business }).select('isActive').lean();
  if (!supplier) throw ApiError.badRequest('Choose one of your own suppliers', [{ field: 'supplier', message: 'Supplier not found' }]);
  if (!supplier.isActive) throw ApiError.badRequest('This supplier is archived', [{ field: 'supplier', message: 'Restore the supplier first' }]);
}

// Turns the client's {product, quantity, unitCost} lines into saved lines. Names,
// SKUs and tax rates come from OUR records, and every total is calculated here.
async function buildLines(user, itemsInput) {
  const ids = itemsInput.map((item) => item.product);
  if (new Set(ids).size !== ids.length) {
    throw ApiError.badRequest('Each product can only appear once in an order', [{ field: 'items', message: 'Remove the duplicate product' }]);
  }

  const [products, business] = await Promise.all([
    Product.find({ _id: { $in: ids }, business: user.business }).select('name sku unit taxRate isActive').lean(),
    Business.findById(user.business).select('taxConfig').lean(),
  ]);
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const defaultRate = business?.taxConfig?.defaultRate ?? 0;

  const items = itemsInput.map((input) => {
    const product = byId.get(input.product);
    if (!product) throw ApiError.badRequest('One of the products was not found', [{ field: 'items', message: 'Product not found' }]);
    if (!product.isActive) {
      throw ApiError.badRequest(`"${product.name}" is archived`, [{ field: 'items', message: `Restore "${product.name}" or remove it` }]);
    }
    const taxRate = product.taxRate ?? defaultRate;
    return {
      product: product._id,
      name: product.name,
      sku: product.sku,
      unit: product.unit,
      quantity: input.quantity,
      unitCost: input.unitCost,
      taxRate,
      ...computeLine({ quantity: input.quantity, unitCost: input.unitCost, taxRate }),
    };
  });

  return { items, ...sumLines(items) };
}

const toDate = (value) => (value ? new Date(`${value}T00:00:00Z`) : null);

export async function createPurchase(user, input) {
  await assertSupplier(user, input.supplier);
  const lines = await buildLines(user, input.items);

  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      // The counter and the order are saved together, so numbers never have gaps
      // from failed saves, and two simultaneous orders never share a number.
      const business = await Business.findByIdAndUpdate(user.business, { $inc: { purchaseOrderCounter: 1 } }, { new: true, session });
      const number = `PO-${String(business.purchaseOrderCounter).padStart(6, '0')}`;
      [order] = await PurchaseOrder.create(
        [
          {
            business: user.business,
            number,
            supplier: input.supplier,
            items: lines.items,
            subtotal: lines.subtotal,
            taxTotal: lines.taxTotal,
            total: lines.total,
            expectedDate: toDate(input.expectedDate),
            notes: input.notes || undefined,
            createdBy: user.id,
          },
        ],
        { session }
      );
    });
    await order.populate(...POPULATE_SUPPLIER);
    return order.toJSON();
  } finally {
    await session.endSession();
  }
}

// Only an order that is still "ordered" can be edited. The status check is part
// of the update itself, so an edit cannot sneak in after the goods were received.
export async function updatePurchase(user, id, input) {
  await assertSupplier(user, input.supplier);
  const lines = await buildLines(user, input.items);

  const order = await PurchaseOrder.findOneAndUpdate(
    { _id: id, business: user.business, status: 'ordered' },
    {
      $set: {
        supplier: input.supplier,
        items: lines.items,
        subtotal: lines.subtotal,
        taxTotal: lines.taxTotal,
        total: lines.total,
        expectedDate: toDate(input.expectedDate),
        notes: input.notes ?? '', // an empty note clears the old one
      },
    },
    { new: true, runValidators: true }
  ).populate(...POPULATE_SUPPLIER);

  if (!order) await explainMissing(user, id, 'edited');
  return order.toJSON();
}

async function explainMissing(user, id, verb) {
  const existing = await PurchaseOrder.findOne({ _id: id, business: user.business }).select('status number').lean();
  if (!existing) throw ApiError.notFound('Purchase order not found');
  throw ApiError.conflict(`${existing.number} is already ${existing.status}, so it cannot be ${verb}`);
}

export async function cancelPurchase(user, id) {
  const order = await PurchaseOrder.findOneAndUpdate(
    { _id: id, business: user.business, status: 'ordered' },
    { $set: { status: 'cancelled', cancelledAt: new Date() } },
    { new: true }
  ).populate(...POPULATE_SUPPLIER);
  if (!order) await explainMissing(user, id, 'cancelled');
  return order.toJSON();
}

// Goods arrived. In ONE transaction:
//   1. mark the order received (only if it is still "ordered")
//   2. add each line's quantity to the product's stock and write a ledger row
//   3. add the order total to what you owe the supplier
// Step 1 is a conditional update, so if two people click Receive together, one
// wins and the other is told it is already received: stock is never added twice.
export async function receivePurchase(user, id) {
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      order = await PurchaseOrder.findOneAndUpdate(
        { _id: id, business: user.business, status: 'ordered' },
        { $set: { status: 'received', receivedAt: new Date(), receivedBy: user.id } },
        { new: true, session }
      );
      if (!order) {
        const existing = await PurchaseOrder.findOne({ _id: id, business: user.business }).select('status number').session(session).lean();
        if (!existing) throw ApiError.notFound('Purchase order not found');
        throw ApiError.conflict(`${existing.number} is already ${existing.status}, so it cannot be received`);
      }

      for (const item of order.items) {
        const product = await Product.findOneAndUpdate(
          { _id: item.product, business: user.business },
          { $inc: { stock: item.quantity } },
          { new: true, session }
        );
        if (!product) throw ApiError.conflict(`"${item.name}" no longer exists, so this order cannot be received`);
        if (product.stock > MAX_STOCK) throw ApiError.badRequest(`Stock of "${item.name}" would be more than ${MAX_STOCK.toLocaleString('en-IN')}`);

        await StockMovement.create(
          [
            {
              business: user.business,
              product: product._id,
              type: MOVEMENT_TYPES.PURCHASE,
              quantityChange: item.quantity,
              stockAfter: product.stock,
              note: order.number,
              purchaseOrder: order._id,
              createdBy: user.id,
            },
          ],
          { session }
        );
      }

      await Supplier.updateOne({ _id: order.supplier, business: user.business }, { $inc: { balance: order.total } }, { session });
    });
    await order.populate(...POPULATE_SUPPLIER);
    return order.toJSON();
  } finally {
    await session.endSession();
  }
}

export async function getPurchase(user, id) {
  const order = await PurchaseOrder.findOne({ _id: id, business: user.business }).populate(...POPULATE_SUPPLIER);
  if (!order) throw ApiError.notFound('Purchase order not found');
  return order.toJSON();
}

export async function listPurchases(user, { page, limit, status, supplier, search }) {
  const filter = { business: user.business };
  if (status) filter.status = status;
  if (supplier) filter.supplier = supplier;
  if (search) filter.number = new RegExp(escapeRegex(search), 'i');

  const [rows, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-items') // the list does not need the lines
      .populate(...POPULATE_SUPPLIER),
    PurchaseOrder.countDocuments(filter),
  ]);
  return {
    items: rows.map((row) => row.toJSON()),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  };
}
