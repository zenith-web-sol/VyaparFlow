import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

const supplierSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: [true, 'Supplier name is required'], trim: true, minlength: 2, maxlength: 100 },
    company: { type: String, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15 },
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
    notes: { type: String, trim: true, maxlength: 500 },

    // What YOU owe this supplier, in paise. It starts at the opening balance, goes
    // up when a purchase order is received, and goes down when you record a
    // payment. It is never edited directly (same idea as Customer.balance).
    balance: {
      type: Number,
      min: [0, 'balance cannot be negative'],
      max: 100_000_000_000,
      validate: { validator: (value) => value == null || Number.isInteger(value), message: 'balance must be a whole number of paise' },
      default: 0,
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

// The list pages sort by name with a case-insensitive collation. An index can only
// serve that sort if it has the SAME collation, so this one does (without it MongoDB
// sorted every row of the business in memory on each page view).
supplierSchema.index({ business: 1, isActive: 1, name: 1 }, { name: 'business_isActive_name_ci', collation: { locale: 'en', strength: 2 } });

export default mongoose.model('Supplier', supplierSchema);
