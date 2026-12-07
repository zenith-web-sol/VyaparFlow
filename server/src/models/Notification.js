import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

export const NOTIFICATION_TYPES = ['low_stock', 'order_created'];

// A message for people in a business ("Basmati Rice is running low"). It is stored once
// per business; `audience` says who sees it ('all' or 'owner'), and `readBy` lists who has
// read it, so one person reading it does not clear it for everyone else.
const notificationSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    audience: { type: String, enum: ['all', 'owner'], default: 'all' },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, maxlength: 300 },
    link: { type: String, maxlength: 120 }, // an in-app path such as /app/orders/123
    readBy: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { transform: cleanJSON } }
);

notificationSchema.index({ business: 1, createdAt: -1, _id: -1 });
// Old notifications clean themselves up after 60 days.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 3600 });

export default mongoose.model('Notification', notificationSchema);
