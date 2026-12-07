// Fills the database with a realistic demo business.
//
//   npm run seed                      about 150 orders over 90 days
//   npm run seed -- --reset           delete the demo business first, then seed again
//   npm run seed -- --orders=2000 --products=1000     a larger set for performance checks
//   npm run seed -- --remove          only delete the demo business
//
// Only the demo business is ever touched (login owner@demo.vyaparflow.test).
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { DEMO, demoExists, removeDemo, seedDemo } from '../seed/seedDemo.js';
import { checkIntegrity } from '../seed/integrity.js';

const args = new Map(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const number = (key, fallback) => (args.has(key) ? Number(args.get(key)) : fallback);

if (env.isProd && !args.has('force-production')) {
  console.error('Refusing to seed while NODE_ENV=production. Pass --force-production if you really mean it.');
  process.exit(1);
}

await connectDB();
let code = 0;
try {
  const orders = number('orders', 150);
  const extraProducts = number('products', 0);
  const days = number('days', 90);
  if (![orders, extraProducts, days].every(Number.isFinite) || orders < 0 || extraProducts < 0 || days < 1 || days > 365) {
    throw new Error('--orders, --products and --days must be numbers (days between 1 and 365)');
  }

  if (args.has('remove') || args.has('reset')) {
    console.log((await removeDemo()) ? 'Removed the existing demo business.' : 'No demo business found.');
    if (args.has('remove')) process.exit(0);
  } else if (await demoExists()) {
    console.error('The demo business already exists. Run with --reset to replace it.');
    process.exit(1);
  }

  const started = Date.now();
  const { stats, credentials, businessId } = await seedDemo({ orders, extraProducts, days, log: console.log });
  const integrity = await checkIntegrity(businessId);
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)}s:`, stats);
  console.log(integrity.ok ? 'Integrity check: everything adds up.' : `Integrity check found ${integrity.problems.length} problem(s):`);
  if (!integrity.ok) {
    console.log(integrity.problems.slice(0, 10));
    code = 1;
  }
  console.log(`\nLog in as the owner:  ${credentials.owner}\nOr as staff:          ${credentials.staff.join(' or ')}\nPassword for all:     ${DEMO.password}`);
} catch (error) {
  console.error('Seeding failed:', error.message);
  code = 1;
} finally {
  await disconnectDB();
}
process.exit(code);
