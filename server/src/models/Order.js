import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';
import { PAYMENT_METHODS } from './Payment.js';

const { Schema } = mongoose;

export const ORDER_STATUSES = ['completed', 'cancelled'];

const paise = { type: Number, required: true, min: 0, validate: Number.isInteger };

// One product line. Name, SKU, unit, tax rate and BOTH prices are copied from the
// product when the sale happens, so the order (and later the invoice and profit
// figures) stays correct if the product is renamed or repriced afterwards.
const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    unit: { type: String, default: 'pcs' },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    unitPrice: paise, // selling price per unit, from the product
    costPrice: paise, // what it cost you, for profit reports (hidden from staff)
    taxRate: { type: Number, required: true, min: 0, max: 100 },
    lineSubtotal: paise,
    taxAmount: paise,
    lineTotal: paise,
  },
  { _id: false }
);

// A sales order (this is also the invoice, see Milestone 12).
//   completed - the sale happened: stock went out and any unpaid part is on the customer's balance
//   cancelled - undone: stock came back and the unpaid part was taken off the customer's balance
const orderSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    number: { type: String, required: true }, // INV-000001
    // null = walk-in customer (must pay in full).
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', default: null },
    status: { type: String, enum: ORDER_STATUSES, default: 'completed' },
    items: { type: [itemSchema], validate: [(items) => items.length > 0, 'An order needs at least one product'] },
    subtotal: paise,
    taxTotal: paise,
    total: paise,
    // Paid at the counter when the order was made. The rest (total - amountPaid)
    // was added to the customer's balance. Later payments go on the customer.
    amountPaid: paise,
    paymentMethod: { type: String, enum: PAYMENT_METHODS },
    notes: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    cancelledAt: Date,
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: { transform: cleanJSON } }
);

orderSchema.index({ business: 1, number: 1 }, { unique: true });
orderSchema.index({ business: 1, createdAt: -1, _id: -1 });
orderSchema.index({ business: 1, status: 1, createdAt: -1 });
orderSchema.index({ business: 1, customer: 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
