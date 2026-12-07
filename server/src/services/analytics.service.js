import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';
import { ROLES } from '../constants/roles.js';
import { addDays, dayString, daysBetween, monthStart, startOfDay } from '../utils/zonedDates.js';

// Dashboard and analytics. Every pipeline starts with a $match on the business
// (the tenant comes from user.business, never from the request), and only
// COMPLETED orders count: a cancelled sale is not revenue.
//
// Definitions (all integer paise):
//   revenue = order totals, tax included          (what customers were charged)
//   sales   = line subtotals, tax excluded
//   profit  = sales - quantity x the cost price saved on the order line
// Profit uses the cost price at the time of the sale, so later price changes
// never rewrite history.

const completed = (business, start, end) => ({ business, status: 'completed', createdAt: { $gte: start, $lt: end } });

async function orderTotals(business, start, end) {
  const [row] = await Order.aggregate([
    { $match: completed(business, start, end) },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        revenue: { $sum: '$total' },
        sales: { $sum: '$subtotal' },
        tax: { $sum: '$taxTotal' },
        paidNow: { $sum: '$amountPaid' },
      },
    },
  ]);
  return { orders: row?.orders ?? 0, revenue: row?.revenue ?? 0, sales: row?.sales ?? 0, tax: row?.tax ?? 0, paidNow: row?.paidNow ?? 0 };
}

async function profitFor(business, start, end) {
  const [row] = await Order.aggregate([
    { $match: completed(business, start, end) },
    { $unwind: '$items' },
    { $group: { _id: null, profit: { $sum: { $subtract: ['$items.lineSubtotal', { $multiply: ['$items.quantity', '$items.costPrice'] }] } } } },
  ]);
  return row?.profit ?? 0;
}

// Per-day (or per-month) rows with every day present, so a chart has no gaps.
async function buildSeries(business, fromStr, toStr, tz, bucket, includeProfit) {
  const start = startOfDay(fromStr, tz);
  const end = startOfDay(addDays(toStr, 1), tz);
  const format = bucket === 'month' ? '%Y-%m' : '%Y-%m-%d';
  const key = { $dateToString: { format, date: '$createdAt', timezone: tz } };

  const [totals, profits] = await Promise.all([
    Order.aggregate([{ $match: completed(business, start, end) }, { $group: { _id: key, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }]),
    includeProfit
      ? Order.aggregate([
          { $match: completed(business, start, end) },
          { $unwind: '$items' },
          { $group: { _id: key, profit: { $sum: { $subtract: ['$items.lineSubtotal', { $multiply: ['$items.quantity', '$items.costPrice'] }] } } } },
        ])
      : [],
  ]);
  const byKey = new Map(totals.map((row) => [row._id, { revenue: row.revenue, orders: row.orders, profit: 0 }]));
  for (const row of profits) if (byKey.has(row._id)) byKey.get(row._id).profit = row.profit;

  const keys = [];
  if (bucket === 'month') {
    let cursor = monthStart(fromStr);
    while (cursor <= toStr) {
      keys.push(cursor.slice(0, 7));
      const [y, m] = cursor.split('-').map(Number);
      cursor = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    }
  } else {
    for (let day = fromStr; day <= toStr; day = addDays(day, 1)) keys.push(day);
  }
  return keys.map((label) => {
    const row = byKey.get(label) ?? { revenue: 0, orders: 0, profit: 0 };
    return { date: label, revenue: row.revenue, orders: row.orders, ...(includeProfit && { profit: row.profit }) };
  });
}

async function inventoryFigures(business) {
  const [row] = await Product.aggregate([
    { $match: { business, isActive: true } },
    {
      $group: {
        _id: null,
        products: { $sum: 1 },
        costValue: { $sum: { $multiply: ['$stock', '$costPrice'] } },
        retailValue: { $sum: { $multiply: ['$stock', '$sellingPrice'] } },
        outOfStock: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } },
        lowStock: { $sum: { $cond: [{ $lte: ['$stock', '$lowStockThreshold'] }, 1, 0] } },
      },
    },
  ]);
  return { products: row?.products ?? 0, costValue: row?.costValue ?? 0, retailValue: row?.retailValue ?? 0, outOfStock: row?.outOfStock ?? 0, lowStock: row?.lowStock ?? 0 };
}

export async function getDashboard(user, { tz }) {
  const business = user.business;
  const isOwner = user.role === ROLES.OWNER;
  const today = dayString(new Date(), tz);
  const tomorrowStart = startOfDay(addDays(today, 1), tz);
  const todayStart = startOfDay(today, tz);
  const monthFrom = monthStart(today);
  const monthStartAt = startOfDay(monthFrom, tz);
  const trendFrom = addDays(today, -6);

  const [todayTotals, monthTotals, trend, receivable, lowStockItems, recent, inventory, productCount] = await Promise.all([
    orderTotals(business, todayStart, tomorrowStart),
    orderTotals(business, monthStartAt, tomorrowStart),
    buildSeries(business, trendFrom, today, tz, 'day', false),
    Customer.aggregate([
      { $match: { business, isActive: true, balance: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$balance' }, customers: { $sum: 1 } } },
    ]),
    Product.find({ business, isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } })
      .select('name sku unit stock lowStockThreshold')
      .sort({ stock: 1, name: 1 })
      .limit(6)
      .lean(),
    Order.find({ business }).select('number customer status total createdAt').sort({ createdAt: -1, _id: -1 }).limit(6).populate('customer', 'name').lean(),
    inventoryFigures(business),
    Product.countDocuments({ business }),
  ]);

  const result = {
    today: { orders: todayTotals.orders, revenue: todayTotals.revenue },
    month: { orders: monthTotals.orders, revenue: monthTotals.revenue },
    receivable: { total: receivable[0]?.total ?? 0, customers: receivable[0]?.customers ?? 0 },
    lowStock: { count: inventory.lowStock, items: lowStockItems.map((p) => ({ id: p._id, name: p.name, sku: p.sku, unit: p.unit, stock: p.stock, threshold: p.lowStockThreshold })) },
    recentOrders: recent.map((o) => ({ id: o._id, number: o.number, status: o.status, total: o.total, createdAt: o.createdAt, customer: o.customer ? { id: o.customer._id, name: o.customer.name } : null })),
    trend,
    hasProducts: productCount > 0,
    range: { today, monthFrom, trendFrom },
  };

  if (isOwner) {
    const [profitToday, profitMonth, payable] = await Promise.all([
      profitFor(business, todayStart, tomorrowStart),
      profitFor(business, monthStartAt, tomorrowStart),
      Supplier.aggregate([{ $match: { business, isActive: true, balance: { $gt: 0 } } }, { $group: { _id: null, total: { $sum: '$balance' }, suppliers: { $sum: 1 } } }]),
    ]);
    result.today.profit = profitToday;
    result.month.profit = profitMonth;
    result.payable = { total: payable[0]?.total ?? 0, suppliers: payable[0]?.suppliers ?? 0 };
    result.inventoryValue = { cost: inventory.costValue, retail: inventory.retailValue };
  }
  return result;
}


// ---- Customer split, payment mix and weekday pattern (owner analytics) ----------

// Profit of one order, worked out inside MongoDB: sales before tax minus what the goods cost.
const ORDER_PROFIT = {
  $sum: { $map: { input: '$items', as: 'line', in: { $subtract: ['$$line.lineSubtotal', { $multiply: ['$$line.quantity', '$$line.costPrice'] }] } } },
};

const emptySegment = () => ({ orders: 0, revenue: 0, sales: 0, profit: 0, paidNow: 0 });

// Walk-in sales have no customer record, so each sale counts as one visit.
async function customerSplit(match) {
  const [rows, repeat] = await Promise.all([
    Order.aggregate([
      { $match: match },
      { $group: { _id: { $cond: [{ $eq: ['$customer', null] }, 'walkIn', 'registered'] }, orders: { $sum: 1 }, revenue: { $sum: '$total' }, sales: { $sum: '$subtotal' }, paidNow: { $sum: '$amountPaid' }, profit: { $sum: ORDER_PROFIT }, customers: { $addToSet: '$customer' } } },
    ]),
    Order.aggregate([
      { $match: { ...match, customer: { $ne: null } } },
      { $group: { _id: '$customer', orders: { $sum: 1 } } },
      { $group: { _id: null, customers: { $sum: 1 }, repeat: { $sum: { $cond: [{ $gte: ['$orders', 2] }, 1, 0] } } } },
    ]),
  ]);
  const byType = { walkIn: emptySegment(), registered: emptySegment() };
  for (const row of rows) byType[row._id] = { orders: row.orders, revenue: row.revenue, sales: row.sales, profit: row.profit, paidNow: row.paidNow };
  const totalRevenue = byType.walkIn.revenue + byType.registered.revenue;
  const shape = (segment) => ({
    orders: segment.orders,
    revenue: segment.revenue,
    profit: segment.profit,
    averageOrder: segment.orders ? Math.round(segment.revenue / segment.orders) : 0,
    marginPercent: segment.sales ? Math.round((segment.profit / segment.sales) * 1000) / 10 : 0,
    sharePercent: totalRevenue ? Math.round((segment.revenue / totalRevenue) * 1000) / 10 : 0,
    onCredit: segment.revenue - segment.paidNow,
  });
  return {
    walkIn: shape(byType.walkIn),
    registered: { ...shape(byType.registered), customers: repeat[0]?.customers ?? 0, repeatCustomers: repeat[0]?.repeat ?? 0 },
  };
}

// Money received at the counter, by how it was paid, plus what was left on credit.
async function paymentMix(match) {
  const rows = await Order.aggregate([
    { $match: { ...match, amountPaid: { $gt: 0 } } },
    { $group: { _id: '$paymentMethod', orders: { $sum: 1 }, amount: { $sum: '$amountPaid' } } },
    { $sort: { amount: -1, _id: 1 } },
  ]);
  return rows.map((row) => ({ method: row._id ?? 'other', orders: row.orders, amount: row.amount }));
}

// Always seven rows, Monday first, so the chart has no gaps.
async function weekdayPattern(match, tz) {
  const rows = await Order.aggregate([
    { $match: match },
    { $group: { _id: { $dayOfWeek: { date: '$createdAt', timezone: tz } }, orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
  ]);
  const byDay = new Map(rows.map((row) => [row._id, row])); // 1 = Sunday ... 7 = Saturday
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return [2, 3, 4, 5, 6, 7, 1].map((day) => ({ day: names[day - 1], orders: byDay.get(day)?.orders ?? 0, revenue: byDay.get(day)?.revenue ?? 0 }));
}

// Owner-only (route).
export async function getAnalytics(user, { from, to, tz }) {
  const business = user.business;
  const today = dayString(new Date(), tz);
  const toStr = to ?? today;
  const fromStr = from ?? addDays(toStr, -29);
  const start = startOfDay(fromStr, tz);
  const end = startOfDay(addDays(toStr, 1), tz);
  const bucket = daysBetween(fromStr, toStr) > 92 ? 'month' : 'day';
  const match = completed(business, start, end);

  const [totals, profit, cancelled, series, topProducts, topCustomers, inventory, customerTypes, payments, weekdays] = await Promise.all([
    orderTotals(business, start, end),
    profitFor(business, start, end),
    Order.countDocuments({ business, status: 'cancelled', createdAt: { $gte: start, $lt: end } }),
    buildSeries(business, fromStr, toStr, tz, bucket, true),
    Order.aggregate([
      { $match: match },
      { $sort: { createdAt: 1 } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $last: '$items.name' },
          sku: { $last: '$items.sku' },
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineSubtotal' },
          profit: { $sum: { $subtract: ['$items.lineSubtotal', { $multiply: ['$items.quantity', '$items.costPrice'] }] } },
        },
      },
      { $sort: { revenue: -1, _id: 1 } },
      { $limit: 10 },
    ]),
    Order.aggregate([
      { $match: { ...match, customer: { $ne: null } } },
      { $group: { _id: '$customer', orders: { $sum: 1 }, total: { $sum: '$total' } } },
      { $sort: { total: -1, _id: 1 } },
      { $limit: 10 },
      { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
    ]),
    inventoryFigures(business),
    customerSplit(match),
    paymentMix(match),
    weekdayPattern(match, tz),
  ]);

  return {
    range: { from: fromStr, to: toStr, tz, bucket },
    summary: {
      revenue: totals.revenue,
      sales: totals.sales,
      taxCollected: totals.tax,
      orders: totals.orders,
      averageOrder: totals.orders ? Math.round(totals.revenue / totals.orders) : 0,
      profit,
      marginPercent: totals.sales ? Math.round((profit / totals.sales) * 1000) / 10 : 0,
      paidAtCounter: totals.paidNow,
      soldOnCredit: totals.revenue - totals.paidNow,
      cancelledOrders: cancelled,
    },
    series,
    topProducts: topProducts.map((row) => ({ id: row._id, name: row.name, sku: row.sku, quantity: row.quantity, revenue: row.revenue, profit: row.profit })),
    topCustomers: topCustomers.map((row) => ({ id: row._id, name: row.customer[0]?.name ?? 'Unknown', orders: row.orders, total: row.total })),
    customerTypes,
    payments,
    weekdays,
    inventory: { products: inventory.products, costValue: inventory.costValue, retailValue: inventory.retailValue, lowStock: inventory.lowStock, outOfStock: inventory.outOfStock },
  };
}
