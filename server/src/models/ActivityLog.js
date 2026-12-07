import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

// "Who did what, and when". One row per important change. Like the stock ledger it
// is only ever added to: rows cannot be edited, and there is no delete in the API.
// The actor's name is copied in, so the row still reads correctly if they are renamed
// or deactivated later.
const activityLogSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true, maxlength: 80 },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, maxlength: 60 }, // e.g. "order.created"
    entityType: { type: String, maxlength: 30 }, // e.g. "order"
    entityId: { type: Schema.Types.ObjectId },
    summary: { type: String, required: true, maxlength: 300 }, // a sentence a person can read
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { transform: cleanJSON } }
);

activityLogSchema.pre('save', function refuseEdits(next) {
  if (!this.isNew) return next(new Error('Activity log rows cannot be edited'));
  return next();
});

// The list sorts by (createdAt, _id), so the indexes end with _id: then no sorting in memory is needed.
activityLogSchema.index({ business: 1, createdAt: -1, _id: -1 });
activityLogSchema.index({ business: 1, actor: 1, createdAt: -1, _id: -1 });

export default mongoose.model('ActivityLog', activityLogSchema);
