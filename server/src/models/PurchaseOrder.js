import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

export const PO_STATUSES = ['ordered', 'received', 'cancelled'];

const paise = { type: Number, required: true, min: 0, validate: Number.isInteger };

// One product line. name / sku / unit are COPIED from the product when the order
// is saved, so the order still reads correctly if the product is renamed later.
const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    unit: { type: String, default: 'pcs' },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    unitCost: paise,
    taxRate: { type: Number, required: true, min: 0, max: 100 },
    lineSubtotal: paise,
    taxAmount: paise,
    lineTotal: paise,
  },
  { _id: false }
);

// A purchase order: what you ordered from a supplier.
//   ordered   - sent to the supplier; can still be edited or cancelled
//   received  - goods arrived: stock, the stock ledger and the supplier's balance were updated
//   cancelled - never arrived
const purchaseOrderSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    number: { type: String, required: true }, // PO-000001
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    status: { type: String, enum: PO_STATUSES, default: 'ordered' },
    items: { type: [itemSchema], validate: [(items) => items.length > 0, 'An order needs at least one product'] },
    subtotal: paise,
    taxTotal: paise,
    total: paise,
    expectedDate: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receivedAt: Date,
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: Date,
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

purchaseOrderSchema.index({ business: 1, number: 1 }, { unique: true });
purchaseOrderSchema.index({ business: 1, createdAt: -1, _id: -1 });
purchaseOrderSchema.index({ business: 1, status: 1, createdAt: -1 });
purchaseOrderSchema.index({ business: 1, supplier: 1, createdAt: -1 });

export default mongoose.model('PurchaseOrder', purchaseOrderSchema);
