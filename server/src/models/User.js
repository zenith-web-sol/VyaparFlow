import mongoose from 'mongoose';
import { ROLES, ROLE_VALUES } from '../constants/roles.js';
import { cleanJSON } from './toJSON.js';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    business: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    // Email is unique across the whole platform (one account = one email), which
    // keeps login simple: we find the user first, and the user knows their business.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // select:false -> never returned by normal queries, only when explicitly
    // requested with .select('+passwordHash') during login.
    passwordHash: { type: String, required: true, select: false },
    // Least privilege: anyone created without an explicit role is staff.
    role: { type: String, enum: ROLE_VALUES, default: ROLES.STAFF },
    isActive: { type: Boolean, default: true },
    // Firebase "sub" of the linked Google account. Set only by Google sign-up or by the
    // person linking Google while logged in (never matched by email alone, see auth.service).
    googleId: { type: String, default: undefined, index: { unique: true, sparse: true } },
    // false for accounts created with Google: they have a random password nobody knows
    // until they use "Forgot password".
    passwordSet: { type: Boolean, default: true },
    // Email-code step after the password. Opt-in, from the Account page.
    twoFactorEnabled: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        cleanJSON(doc, ret);
        ret.googleLinked = Boolean(ret.googleId);
        delete ret.googleId; // the id itself is not for the browser
        return ret;
      },
    },
  }
);

export default mongoose.model('User', userSchema);
