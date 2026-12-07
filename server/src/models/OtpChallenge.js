import mongoose from 'mongoose';

const { Schema } = mongoose;

export const OTP_PURPOSES = ['login', 'reset', 'security'];

// One emailed 6-digit code. We store only hashes: the code (keyed with a server
// secret) and the random token the browser holds to say "this is my challenge".
// Rows delete themselves after expiry.
const otpChallengeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    sendCount: { type: Number, default: 1 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpChallengeSchema.index({ user: 1, purpose: 1 });

export default mongoose.model('OtpChallenge', otpChallengeSchema);
