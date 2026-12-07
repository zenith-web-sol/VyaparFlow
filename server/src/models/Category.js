import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

// A product category ("Rice", "Pulses"). Belongs to one business.
const categorySchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    name: { type: String, required: [true, 'Category name is required'], trim: true, minlength: 2, maxlength: 60 },
    // Lowercase copy of the name. The unique index below uses it so that
    // "Rice" and "rice" count as the same category within one business.
    nameKey: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        cleanJSON(doc, ret);
        delete ret.nameKey;
        return ret;
      },
    },
  }
);

categorySchema.pre('validate', function setNameKey(next) {
  if (typeof this.name === 'string') this.nameKey = this.name.trim().toLowerCase();
  next();
});

categorySchema.index({ business: 1, nameKey: 1 }, { unique: true });

export default mongoose.model('Category', categorySchema);
