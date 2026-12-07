import Business from '../models/Business.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';

// Checks that the numbers in the database agree with each other. Run it after a
// seed, a restore or any manual edit in Atlas. Returns a list of problems (empty =
// everything adds up). Pass a business id to check one business, or nothing for all.
//
// What it proves:
//   1. A product's stock equals the sum of its stock-ledger rows.
//   2. Walking each product's ledger in order, every row's "stockAfter" is the running total.
//   3. Nothing is negative: stock, customer balance, supplier balance.
//   4. Each order adds up (lines, tax, total) and was never paid more than its total.
//   5. Every sale has exactly one ledger row per product line, and a cancelled
//      sale has one return row per line.
//   6. Order and purchase numbers have no gaps (the counters match the row counts).
// It does NOT prove customer or supplier balances: they start from an opening
// balance that is not recorded as a separate row.
export async function checkIntegrity(businessId) {
  const scope = businessId ? { business: businessId } : {};
  const problems = [];
  const add = (check, message, sample) => problems.push({ check, message, ...(sample && { sample }) });

  // 1. stock = ledger sum
  const ledger = await StockMovement.aggregate([{ $match: scope }, { $group: { _id: '$product', total: { $sum: '$quantityChange' } } }]);
  const ledgerTotal = new Map(ledger.map((row) => [String(row._id), row.total]));
  const products = await Product.find(scope).select('name sku stock').lean();
  for (const product of products) {
    const expected = ledgerTotal.get(String(product._id)) ?? 0;
    if (product.stock !== expected) add('stock-ledger', `${product.sku}: stock is ${product.stock} but the ledger adds up to ${expected}`, String(product._id));
    if (product.stock < 0) add('negative-stock', `${product.sku} has negative stock (${product.stock})`, String(product._id));
  }

  // 2. running total on every row
  const broken = await StockMovement.aggregate([
    { $match: scope },
    { $setWindowFields: { partitionBy: '$product', sortBy: { _id: 1 }, output: { running: { $sum: '$quantityChange', window: { documents: ['unbounded', 'current'] } } } } },
    { $match: { $expr: { $ne: ['$running', '$stockAfter'] } } },
    { $limit: 5 },
    { $project: { product: 1, running: 1, stockAfter: 1 } },
  ]);
  for (const row of broken) add('ledger-running-total', `A ledger row says stock was ${row.stockAfter} but the rows before it add up to ${row.running}`, String(row._id));

  // 3. balances
  const negativeCustomers = await Customer.countDocuments({ ...scope, balance: { $lt: 0 } });
  if (negativeCustomers) add('negative-balance', `${negativeCustomers} customer(s) have a negative balance`);
  const negativeSuppliers = await Supplier.countDocuments({ ...scope, balance: { $lt: 0 } });
  if (negativeSuppliers) add('negative-balance', `${negativeSuppliers} supplier(s) have a negative balance`);

  // 4 and 5. orders
  const salesByOrder = new Map();
  const returnsByOrder = new Map();
  const movementCounts = await StockMovement.aggregate([
    { $match: { ...scope, type: { $in: ['sale', 'sale_cancel'] } } },
    { $group: { _id: { order: '$order', type: '$type' }, count: { $sum: 1 } } },
  ]);
  for (const row of movementCounts) (row._id.type === 'sale' ? salesByOrder : returnsByOrder).set(String(row._id.order), row.count);

  const perBusinessOrders = new Map();
  for await (const order of Order.find(scope).select('business number items subtotal taxTotal total amountPaid status').lean().cursor()) {
    const key = String(order.business);
    perBusinessOrders.set(key, (perBusinessOrders.get(key) ?? 0) + 1);
    const lineSubtotal = order.items.reduce((sum, item) => sum + item.lineSubtotal, 0);
    const lineTax = order.items.reduce((sum, item) => sum + item.taxAmount, 0);
    if (lineSubtotal !== order.subtotal || lineTax !== order.taxTotal) add('order-lines', `${order.number}: lines do not add up to the subtotal or tax`, String(order._id));
    if (order.subtotal + order.taxTotal !== order.total) add('order-total', `${order.number}: subtotal + tax is not the total`, String(order._id));
    if (order.amountPaid > order.total) add('order-paid', `${order.number}: paid more than the total`, String(order._id));
    if ((salesByOrder.get(String(order._id)) ?? 0) !== order.items.length) add('order-ledger', `${order.number}: expected ${order.items.length} sale row(s) in the stock ledger`, String(order._id));
    const returns = returnsByOrder.get(String(order._id)) ?? 0;
    if (order.status === 'cancelled' && returns !== order.items.length) add('order-ledger', `${order.number}: cancelled but has ${returns} return row(s)`, String(order._id));
    if (order.status === 'completed' && returns !== 0) add('order-ledger', `${order.number}: completed but has return rows`, String(order._id));
  }

  // 6. numbering
  const purchaseCounts = new Map((await PurchaseOrder.aggregate([{ $match: scope }, { $group: { _id: '$business', count: { $sum: 1 } } }])).map((r) => [String(r._id), r.count]));
  for await (const business of Business.find(businessId ? { _id: businessId } : {}).select('name invoiceCounter purchaseOrderCounter').lean().cursor()) {
    const orders = perBusinessOrders.get(String(business._id)) ?? 0;
    // Businesses created before a counter existed have no value stored: that means 0.
    const invoiceCounter = business.invoiceCounter ?? 0;
    const purchaseCounter = business.purchaseOrderCounter ?? 0;
    if (orders !== invoiceCounter) add('order-numbers', `${business.name}: ${orders} orders but the invoice counter is ${invoiceCounter}`);
    const purchases = purchaseCounts.get(String(business._id)) ?? 0;
    if (purchases !== purchaseCounter) add('purchase-numbers', `${business.name}: ${purchases} purchase orders but the counter is ${purchaseCounter}`);
  }

  return { ok: problems.length === 0, problems, checked: { products: products.length, ledgerRows: ledger.length } };
}
