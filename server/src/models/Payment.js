import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

export const PAYMENT_METHODS = ['cash', 'upi', 'bank', 'cheque', 'other'];

// Money moving between you and a supplier (you pay) or a customer (they pay,
// added in Milestone 10). Exactly one of supplier / customer is set.
// Like the stock ledger, rows are only ever added, never edited or deleted.
const paymentSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    customer: { type: Schema.Types.ObjectId, ref: 'Customer' },
    amount: {
      type: Number,
      required: true,
      min: [1, 'Amount must be at least 1 paisa'],
      max: 100_000_000_000,
      validate: { validator: Number.isInteger, message: 'Amount must be a whole number of paise' },
    },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    note: { type: String, trim: true, maxlength: 200 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { transform: cleanJSON } }
);

paymentSchema.pre('validate', function exactlyOneParty(next) {
  if (Boolean(this.supplier) === Boolean(this.customer)) {
    return next(new Error('A payment belongs to either a supplier or a customer'));
  }
  return next();
});

paymentSchema.pre('save', function refuseEdits(next) {
  if (!this.isNew) return next(new Error('Payments cannot be edited'));
  return next();
});

paymentSchema.index({ business: 1, supplier: 1, createdAt: -1 });
paymentSchema.index({ business: 1, customer: 1, createdAt: -1 });

export default mongoose.model('Payment', paymentSchema);
