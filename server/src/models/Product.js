import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

const wholeNumber = {
  validator: Number.isInteger,
  message: '{PATH} must be a whole number',
};

// Money is stored as integer paise (see utils/money.js).
const paiseField = (extra = {}) => ({
  type: Number,
  min: [0, '{PATH} cannot be negative'],
  max: [10_000_000_000, '{PATH} is too large'], // 10 crore rupees
  validate: wholeNumber,
  ...extra,
});

const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true }, // needed to delete the file later
    provider: { type: String, enum: ['cloudinary', 'local'], required: true },
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: [true, 'Product name is required'], trim: true, minlength: 2, maxlength: 120 },
    sku: { type: String, required: [true, 'SKU is required'], trim: true, uppercase: true, maxlength: 40 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    description: { type: String, trim: true, maxlength: 1000 },
    unit: { type: String, trim: true, maxlength: 20, default: 'pcs' }, // pcs, kg, box, ...

    costPrice: paiseField({ default: 0 }), // what you pay; owner-only (see product.service)
    sellingPrice: paiseField({ required: [true, 'Selling price is required'] }),
    // null means "use the business default tax rate" (Business.taxConfig.defaultRate).
    taxRate: { type: Number, min: 0, max: 100, default: null },

    // Quantity on hand. It is set once when the product is created (opening stock).
    // After that it only changes through stock adjustments and orders (M7, M10),
    // never through the product edit form, so every change leaves a trail.
    stock: { type: Number, min: [0, 'Stock cannot be negative'], validate: wholeNumber, default: 0 },
    lowStockThreshold: { type: Number, min: 0, validate: wholeNumber, default: 0 },

    image: { type: imageSchema, default: null },
    // Products are archived, not deleted: past orders keep pointing at them.
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

// The SKU is unique within a business (two businesses may both use "RICE-5KG").
productSchema.index({ business: 1, sku: 1 }, { unique: true });
// The list pages sort by name with a case-insensitive collation. An index can only
// serve that sort if it has the SAME collation, so this one does (without it MongoDB
// sorted every row of the business in memory on each page view).
productSchema.index({ business: 1, isActive: 1, name: 1 }, { name: 'business_isActive_name_ci', collation: { locale: 'en', strength: 2 } });
productSchema.index({ business: 1, category: 1 });

export default mongoose.model('Product', productSchema);
