import Customer from '../models/Customer.js';
import Notification from '../models/Notification.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
import ActivityLog from '../models/ActivityLog.js';

const CI = { locale: 'en', strength: 2 };

// The queries behind the busiest screens, written the way the services run them.
// `sorted: true` marks queries that must be served by an index in sort order.
export function queryPlans(business) {
  const first = (Model, filter) => Model.findOne(filter).select('_id').lean();
  return [
    { name: 'Products list (active, by name)', sorted: true, explain: () => Product.find({ business, isActive: true }).collation(CI).sort({ name: 1 }).limit(20).explain('executionStats') },
    { name: 'Customers list (active, by name)', sorted: true, explain: () => Customer.find({ business, isActive: true }).collation(CI).sort({ name: 1 }).limit(20).explain('executionStats') },
    { name: 'Suppliers list (active, by name)', sorted: true, explain: () => Supplier.find({ business, isActive: true }).collation(CI).sort({ name: 1 }).limit(20).explain('executionStats') },
    { name: 'Customers who owe, biggest first', explain: () => Customer.find({ business, balance: { $gt: 0 } }).sort({ balance: -1, name: 1 }).limit(20).explain('executionStats') },
    { name: 'Orders list (newest first)', sorted: true, explain: () => Order.find({ business }).sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats') },
    { name: 'Orders by status', sorted: true, explain: () => Order.find({ business, status: 'completed' }).sort({ createdAt: -1 }).limit(20).explain('executionStats') },
    { name: 'Orders of one customer', explain: async () => Order.find({ business, customer: (await first(Customer, { business }))?._id }).sort({ createdAt: -1 }).limit(20).explain('executionStats') },
    { name: 'Dashboard: completed orders in a date range', explain: () => Order.find({ business, status: 'completed', createdAt: { $gte: new Date(Date.now() - 30 * 864e5), $lt: new Date() } }).explain('executionStats') },
    { name: 'Purchase orders (newest first)', sorted: true, explain: () => PurchaseOrder.find({ business }).sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats') },
    { name: 'Stock history, whole business', sorted: true, explain: () => StockMovement.find({ business }).sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats') },
    { name: 'Stock history, one product', explain: async () => StockMovement.find({ business, product: (await first(Product, { business }))?._id }).sort({ createdAt: -1 }).limit(20).explain('executionStats') },
    { name: 'Customer payments', explain: async () => Payment.find({ business, customer: (await first(Customer, { business }))?._id }).sort({ createdAt: -1 }).limit(20).explain('executionStats') },
    { name: 'Activity log (newest first)', sorted: true, explain: () => ActivityLog.find({ business }).sort({ createdAt: -1, _id: -1 }).limit(25).explain('executionStats') },
    { name: 'Notifications (newest first)', sorted: true, explain: () => Notification.find({ business, audience: { $in: ['all', 'owner'] } }).sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats') },
  ];
}

// Collects every stage name in a plan (IXSCAN, FETCH, SORT, COLLSCAN, ...).
export function stagesOf(node, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (node.stage) found.push(node.stage);
  for (const key of ['inputStage', 'inputStages', 'queryPlan', 'winningPlan', 'executionStages']) {
    const child = node[key];
    if (Array.isArray(child)) child.forEach((c) => stagesOf(c, found));
    else stagesOf(child, found);
  }
  return found;
}

export async function runPlans(business) {
  const rows = [];
  for (const plan of queryPlans(business)) {
    const result = await plan.explain();
    const stats = result.executionStats ?? {};
    const stages = stagesOf(result.queryPlanner?.winningPlan);
    rows.push({
      name: plan.name,
      stages: [...new Set(stages)].join(' > '),
      collscan: stages.includes('COLLSCAN'),
      blockingSort: stages.includes('SORT'),
      sorted: Boolean(plan.sorted),
      examined: stats.totalDocsExamined ?? 0,
      returned: stats.nReturned ?? 0,
      keys: stats.totalKeysExamined ?? 0,
      ms: stats.executionTimeMillis ?? 0,
    });
  }
  return rows;
}
