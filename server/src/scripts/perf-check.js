// Shows how the busiest queries run on YOUR data: which index each uses, how many
// documents MongoDB had to look at, and how long it took. Best used after a larger
// seed:  npm run seed -- --reset --orders=2000 --products=1000   then   npm run perf
import { connectDB, disconnectDB } from '../config/db.js';
import { runPlans } from '../seed/perfCheck.js';
import Order from '../models/Order.js';
import Business from '../models/Business.js';
import { getDashboard, getAnalytics } from '../services/analytics.service.js';
import { listOrders } from '../services/order.service.js';
import { listProducts } from '../services/product.service.js';

await connectDB();
let code = 0;
try {
  // The business with the most orders is the interesting one.
  const [top] = await Order.aggregate([{ $group: { _id: '$business', orders: { $sum: 1 } } }, { $sort: { orders: -1 } }, { $limit: 1 }]);
  if (!top) {
    console.log('There are no orders yet. Run: npm run seed');
    process.exit(0);
  }
  const business = await Business.findById(top._id).select('name').lean();
  console.log(`Business: ${business.name} (${top.orders} orders)\n`);

  const rows = await runPlans(top._id);
  console.table(rows.map((r) => ({ query: r.name, plan: r.stages, 'docs examined': r.examined, returned: r.returned, ms: r.ms })));
  for (const row of rows) {
    if (row.collscan) { console.log(`PROBLEM: "${row.name}" reads the whole collection (COLLSCAN). It needs an index.`); code = 1; }
    else if (row.sorted && row.blockingSort) console.log(`NOTE: "${row.name}" sorts in memory. Fine for small data, worth an index if it grows.`);
    else if (row.examined > Math.max(100, row.returned * 20)) console.log(`NOTE: "${row.name}" examined ${row.examined} documents to return ${row.returned}.`);
  }

  // Whole service calls, the way the API runs them.
  const owner = { id: String(top._id), business: top._id, role: 'owner' };
  const timed = async (label, fn) => {
    const t = Date.now();
    await fn();
    return { call: label, ms: Date.now() - t };
  };
  console.log('\nService calls (first call includes warm-up):');
  console.table([
    await timed('Dashboard', () => getDashboard(owner, { tz: 'Asia/Kolkata' })),
    await timed('Analytics, last 30 days', () => getAnalytics(owner, { from: new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to: new Date().toISOString().slice(0, 10), tz: 'Asia/Kolkata' })),
    await timed('Orders page 1', () => listOrders(owner, { page: 1, limit: 20 })),
    await timed('Products page 1', () => listProducts(owner, { page: 1, limit: 20, status: 'active', sort: 'name' })),
  ]);
} catch (error) {
  console.error('Performance check failed:', error.message);
  code = 1;
} finally {
  await disconnectDB();
}
process.exit(code);
