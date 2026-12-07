// Checks that the database adds up (stock vs ledger, order totals, numbering).
//   npm run verify:data
// Safe to run any time: it only reads.
import { connectDB, disconnectDB } from '../config/db.js';
import { checkIntegrity } from '../seed/integrity.js';

await connectDB();
let code = 0;
try {
  const result = await checkIntegrity();
  console.log(`Checked ${result.checked.products} products.`);
  if (result.ok) console.log('Everything adds up.');
  else {
    console.log(`${result.problems.length} problem(s):`);
    for (const problem of result.problems.slice(0, 50)) console.log(` - [${problem.check}] ${problem.message}`);
    code = 1;
  }
} finally {
  await disconnectDB();
}
process.exit(code);
