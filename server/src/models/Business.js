import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

// A Business is one customer's private workspace (the tenant). Every other
// business-owned collection stores a `business` reference to this document.
const businessSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    taxId: { type: String, trim: true, maxlength: 30 }, // e.g. GSTIN, optional
    phone: { type: String, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 }, // shown on invoices
    address: {
      type: new Schema(
        {
          line1: { type: String, trim: true, maxlength: 150 },
          city: { type: String, trim: true, maxlength: 60 },
          state: { type: String, trim: true, maxlength: 60 },
          pincode: { type: String, trim: true, maxlength: 12 },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    currency: { type: String, default: 'INR', uppercase: true, match: /^[A-Z]{3}$/ },
    // Tax is configuration, not hardcoded. The default rate is a percentage
    // (0 until the owner sets it) and can be overridden per product or order.
    taxConfig: {
      label: { type: String, default: 'GST', trim: true, maxlength: 20 },
      defaultRate: { type: Number, default: 0, min: 0, max: 100 },
    },
    // Printed at the bottom of every invoice (bank details, terms, thank-you line).
    invoiceNote: { type: String, trim: true, maxlength: 300 },
    invoicePrefix: { type: String, default: 'INV', uppercase: true, trim: true, maxlength: 10 },
    // Incremented atomically ($inc) when an invoice is issued (Milestone 12).
    invoiceCounter: { type: Number, default: 0, min: 0 },
    // Same idea for purchase order numbers (PO-000001, PO-000002, ...).
    purchaseOrderCounter: { type: Number, default: 0, min: 0 },
    // The plan the business has paid for. Only the billing service writes this, after a
    // payment is verified. When currentPeriodEnd passes, the business is back on Starter
    // (worked out when read; no background job).
    subscription: {
      plan: { type: String, default: 'starter' },
      period: { type: String, enum: ['monthly', 'yearly'] },
      currentPeriodEnd: { type: Date },
    },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

export default mongoose.model('Business', businessSchema);
