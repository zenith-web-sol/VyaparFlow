import mongoose from 'mongoose';

const { Schema } = mongoose;

// One row per issued refresh token (one per logged-in device/browser).
// This is what lets us revoke tokens: a JWT alone cannot be "un-issued".
const refreshSessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jti: { type: String, required: true, unique: true }, // matches the token's jti claim
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// MongoDB deletes the row automatically once expiresAt has passed.
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('RefreshSession', refreshSessionSchema);
