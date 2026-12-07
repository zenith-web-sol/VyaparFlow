// Adds the demo pictures to the demo business's products that have none yet.
// Safe to run again; products that already have a picture are left alone.
//
//   npm run seed:images
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { ROLES } from '../constants/roles.js';
import { DEMO } from '../seed/seedDemo.js';
import { attachDemoImage } from '../seed/demoImages.js';

await connectDB();
let code = 0;
try {
  const ownerDoc = await User.findOne({ email: DEMO.owner.email, role: ROLES.OWNER }).lean();
  if (!ownerDoc) throw new Error(`The demo business does not exist. Run "npm run seed" first (owner ${DEMO.owner.email}).`);
  const owner = { id: String(ownerDoc._id), business: ownerDoc.business, role: ROLES.OWNER, name: ownerDoc.name, email: ownerDoc.email };
  const products = await Product.find({ business: ownerDoc.business, $or: [{ image: null }, { image: { $exists: false } }] }).select('sku').lean();
  let added = 0;
  for (const product of products) if (await attachDemoImage(owner, String(product._id), product.sku)) added += 1;
  console.log(`Added ${added} pictures (${products.length - added} products had no matching picture).`);
} catch (error) {
  console.error(error.message);
  code = 1;
} finally {
  await disconnectDB();
}
process.exit(code);
