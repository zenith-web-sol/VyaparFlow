import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

// One row per attempt to buy a plan. It is created when checkout starts (status
// "created") and flips to "paid" only after the server has verified Razorpay's
// signature. Rows are never deleted: they are the billing history and the receipts.
const planPaymentSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, required: true },
    period: { type: String, enum: ['monthly', 'yearly'], required: true },
    amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'Amount must be whole paise' } },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['created', 'paid'], default: 'created' },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String },
    receiptNumber: { type: String }, // set when paid, e.g. VF-2026-000001
    paidAt: { type: Date },
    periodStart: { type: Date },
    periodEnd: { type: Date },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

planPaymentSchema.index({ business: 1, createdAt: -1 });
planPaymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

export default mongoose.model('PlanPayment', planPaymentSchema);
