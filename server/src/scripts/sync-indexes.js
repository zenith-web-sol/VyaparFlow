// Makes the indexes in your database match the models exactly: builds new ones and
// removes ones the code no longer uses (for example after the M14 index changes).
//   npm run indexes:sync
// Safe to run any time. Large collections may take a moment to build.
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import '../models/ActivityLog.js';
import '../models/Business.js';
import '../models/Category.js';
import '../models/Customer.js';
import '../models/Notification.js';
import '../models/Order.js';
import '../models/Payment.js';
import '../models/Product.js';
import '../models/PurchaseOrder.js';
import '../models/RefreshSession.js';
import '../models/StockMovement.js';
import '../models/Supplier.js';
import '../models/User.js';

await connectDB();
let code = 0;
try {
  for (const Model of Object.values(mongoose.models)) {
    const dropped = await Model.syncIndexes();
    console.log(`${Model.modelName}: ${dropped.length ? `removed ${dropped.join(', ')}` : 'up to date'}`);
  }
} catch (error) {
  console.error('Index sync failed:', error.message);
  code = 1;
} finally {
  await disconnectDB();
}
process.exit(code);
