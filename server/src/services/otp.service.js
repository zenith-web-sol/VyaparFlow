import crypto from 'node:crypto';
import OtpChallenge from '../models/OtpChallenge.js';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { mailConfigured, sendMail } from '../utils/mailer.js';

// Emailed one-time codes. Used for: the second step of login (purpose "login"), forgot
// password ("reset") and turning two-step verification on or off ("security").
//
// Rules, all enforced here:
//   - a code is 6 digits and lives 10 minutes
//   - at most 5 wrong guesses per challenge, then it is dead
//   - a code works once
//   - a new email can be sent at most every 60 seconds, 5 times per challenge
//   - only hashes are stored; the browser holds a random token that names its challenge
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_AFTER_MS = 60 * 1000;
const MAX_SENDS = 5;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const hashCode = (userId, purpose, code) =>
  crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(`${userId}:${purpose}:${code}`).digest('hex');
const makeCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
export const makeToken = () => crypto.randomBytes(32).toString('base64url');

const SUBJECTS = { login: 'Your VyaparFlow login code', reset: 'Reset your VyaparFlow password', security: 'Confirm your VyaparFlow security change' };
const INTRO = {
  login: 'Use this code to finish logging in.',
  reset: 'Use this code to choose a new password.',
  security: 'Use this code to confirm the change to your sign-in security.',
};

async function deliver(user, purpose, code) {
  const text = `Hello ${user.name},\n\n${INTRO[purpose]}\n\n    ${code}\n\nThe code works for 10 minutes. If you did not ask for it, ignore this email and nobody can use it without the code. Never share it with anyone, including VyaparFlow staff.\n`;
  // In development the code is always printed in this server's terminal, even when an
  // email provider is set up, so the flow can be tried without opening a mailbox.
  if (env.NODE_ENV === 'development') console.log(`[dev only] ${purpose} code for ${user.email}: ${code}`);
  const { sent } = await sendMail({ to: user.email, subject: SUBJECTS[purpose], text });
  if (sent) return true;
  return env.NODE_ENV !== 'production';
}

// Creates a challenge (replacing any older one for the same person and purpose) and
// emails the code. Returns the token the browser must send back with the code.
export async function startChallenge(user, purpose) {
  if (env.NODE_ENV === 'production' && !mailConfigured) throw new ApiError(503, 'Email is not set up on this server, so codes cannot be sent');
  const token = makeToken();
  const code = makeCode();
  await OtpChallenge.deleteMany({ user: user._id, purpose });
  const challenge = await OtpChallenge.create({
    user: user._id,
    purpose,
    tokenHash: sha256(token),
    codeHash: hashCode(user._id, purpose, code),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });
  if (!(await deliver(user, purpose, code))) {
    await challenge.deleteOne();
    throw new ApiError(503, 'We could not send the email right now. Please try again in a moment.');
  }
  return token;
}

// Sends a fresh code for an existing challenge. It answers the same way whether or not
// anything was sent (unknown token, too soon, too many sends), so nobody can use it to
// find out which tokens or emails are real.
export async function resend(token) {
  const challenge = await OtpChallenge.findOne({ tokenHash: sha256(String(token)), consumedAt: null, expiresAt: { $gt: new Date() } });
  if (!challenge || challenge.sendCount >= MAX_SENDS || Date.now() - challenge.lastSentAt.getTime() < RESEND_AFTER_MS) return;
  const person = await User.findById(challenge.user);
  if (!person || !person.isActive) return;
  const code = makeCode();
  challenge.codeHash = hashCode(challenge.user, challenge.purpose, code);
  challenge.sendCount += 1;
  challenge.lastSentAt = new Date();
  challenge.attempts = 0;
  challenge.expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await challenge.save();
  await deliver(person, challenge.purpose, code);
}

// True when an email for this person and purpose went out in the last minute.
export async function recentlySent(user, purpose) {
  return Boolean(await OtpChallenge.exists({ user: user._id, purpose, lastSentAt: { $gt: new Date(Date.now() - RESEND_AFTER_MS) } }));
}

const BAD_CODE = 'That code is incorrect or has expired';

// Checks a code and uses it up. Returns the id of the user the challenge belongs to.
export async function verifyChallenge(token, purpose, code) {
  const tokenHash = sha256(String(token));
  // Count the guess first, atomically, so parallel guesses cannot exceed the limit.
  const challenge = await OtpChallenge.findOneAndUpdate(
    { tokenHash, purpose, consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } }
  );
  if (!challenge) throw ApiError.badRequest(BAD_CODE);

  const expected = Buffer.from(challenge.codeHash, 'hex');
  const given = Buffer.from(hashCode(challenge.user, purpose, String(code)), 'hex');
  if (!crypto.timingSafeEqual(expected, given)) {
    const left = MAX_ATTEMPTS - (challenge.attempts + 1);
    throw ApiError.badRequest(left > 0 ? `${BAD_CODE}. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Please start again.');
  }
  const used = await OtpChallenge.updateOne({ _id: challenge._id, consumedAt: null }, { consumedAt: new Date() });
  if (used.modifiedCount !== 1) throw ApiError.badRequest(BAD_CODE);
  return challenge.user;
}
