import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';
import { ALL_REASONS, MOVEMENT_TYPE_VALUES } from '../constants/stock.js';

const { Schema } = mongoose;

// The stock ledger: one row for EVERY change to a product's stock.
// Rows are only ever added. A mistake is fixed by adding a new correcting row,
// never by editing or deleting an old one, so the history can always be trusted.
// Product.stock is the running total; stockAfter on each row lets you check it.
const stockMovementSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: MOVEMENT_TYPE_VALUES, required: true },
    // Positive = stock came in, negative = stock went out.
    quantityChange: {
      type: Number,
      required: true,
      validate: [{ validator: Number.isInteger, message: 'Quantity must be a whole number' }, { validator: (v) => v !== 0, message: 'Quantity cannot be zero' }],
    },
    stockAfter: { type: Number, required: true, min: 0, validate: Number.isInteger },
    reason: { type: String, enum: ALL_REASONS },
    note: { type: String, trim: true, maxlength: 300 },
    // Set for type 'purchase': the purchase order whose goods arrived.
    purchaseOrder: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder' },
    // Set for type 'sale' / 'sale_cancel': the sales order behind the change.
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { transform: cleanJSON } }
);

// Safety net: saving an existing row again (an edit) is refused.
stockMovementSchema.pre('save', function refuseEdits(next) {
  if (!this.isNew) return next(new Error('Stock movements cannot be edited'));
  return next();
});

stockMovementSchema.index({ business: 1, product: 1, createdAt: -1 });
stockMovementSchema.index({ business: 1, createdAt: -1, _id: -1 });

export default mongoose.model('StockMovement', stockMovementSchema);
