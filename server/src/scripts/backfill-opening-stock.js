// One-off helper for products created before the stock ledger existed (M6).
// For every product that has stock but no ledger rows, it adds one "opening"
// row for the current stock, so the ledger adds up. Safe to run twice: products
// that already have a row are skipped.
//
// Run from the server folder:  npm run backfill:stock
import { connectDB, disconnectDB } from '../config/db.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import User from '../models/User.js';
import { MOVEMENT_TYPES } from '../constants/stock.js';
import { ROLES } from '../constants/roles.js';

await connectDB();
try {
  const withLedger = new Set((await StockMovement.distinct('product')).map(String));
  const products = await Product.find({ stock: { $gt: 0 } }).select('business stock createdAt').lean();

  let added = 0;
  const owners = new Map(); // business id -> owner user id
  for (const product of products) {
    if (withLedger.has(String(product._id))) continue;

    const key = String(product.business);
    if (!owners.has(key)) {
      const owner = await User.findOne({ business: product.business, role: ROLES.OWNER }).select('_id').lean();
      owners.set(key, owner?._id ?? null);
    }
    const createdBy = owners.get(key);
    if (!createdBy) {
      console.warn(`Skipped product ${product._id}: its business has no owner`);
      continue;
    }

    await StockMovement.create({
      business: product.business,
      product: product._id,
      type: MOVEMENT_TYPES.OPENING,
      quantityChange: product.stock,
      stockAfter: product.stock,
      reason: 'opening',
      note: 'Added when the stock ledger was introduced',
      createdBy,
      createdAt: product.createdAt, // keeps it at the start of the product's history
    });
    added += 1;
  }
  console.log(`Done. Added ${added} opening row(s) for ${products.length} product(s) with stock.`);
} finally {
  await disconnectDB();
}
