import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

const wholePaise = {
  type: Number,
  min: [0, '{PATH} cannot be negative'],
  max: [100_000_000_000, '{PATH} is too large'],
  // null is allowed (creditLimit = "no limit"). Mongoose skips custom validators only
  // for undefined, not for null, so null must be accepted here explicitly.
  validate: { validator: (value) => value == null || Number.isInteger(value), message: '{PATH} must be a whole number of paise' },
};

// A buyer. Belongs to one business, like every other record.
const customerSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: [true, 'Customer name is required'], trim: true, minlength: 2, maxlength: 100 },
    company: { type: String, trim: true, maxlength: 100 }, // shop or firm name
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

    // Most the customer may owe you before new credit sales are blocked.
    // null = no limit. Owner-only.
    creditLimit: { ...wholePaise, default: null },

    // What the customer owes you right now, in paise. It starts at the opening
    // balance (dues from before you used VyaparFlow). From then on it changes
    // only through orders and payments (Milestone 10), never by editing the
    // customer, the same idea as Product.stock.
    balance: { ...wholePaise, default: 0 },

    // Archived, not deleted: past orders keep pointing at them.
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

// The list pages sort by name with a case-insensitive collation. An index can only
// serve that sort if it has the SAME collation, so this one does (without it MongoDB
// sorted every row of the business in memory on each page view).
customerSchema.index({ business: 1, isActive: 1, name: 1 }, { name: 'business_isActive_name_ci', collation: { locale: 'en', strength: 2 } });
customerSchema.index({ business: 1, balance: -1 });

export default mongoose.model('Customer', customerSchema);
