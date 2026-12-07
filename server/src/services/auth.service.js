import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Business from '../models/Business.js';
import User from '../models/User.js';
import RefreshSession from '../models/RefreshSession.js';
import { ROLES } from '../constants/roles.js';
import { disconnectUser } from '../realtime/realtime.js';
import * as otp from './otp.service.js';
import { verifyGoogleIdToken } from '../utils/googleToken.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { parseDuration } from '../utils/duration.js';
import { sendMail } from '../utils/mailer.js';
import { buttonEmail } from '../utils/emailTemplate.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

// 12 rounds is a sensible production cost. Tests use 4 so they stay fast.
const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
const REFRESH_TTL_MS = parseDuration(env.JWT_REFRESH_EXPIRES);

// Used to make "unknown email" take as long as "wrong password" (see login).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

// Creates a refresh session row + both tokens.
async function issueSession(user) {
  const jti = crypto.randomUUID();
  const refreshToken = signRefreshToken(user._id, jti, Math.floor(REFRESH_TTL_MS / 1000));
  await RefreshSession.create({
    user: user._id,
    jti,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  return { accessToken: signAccessToken(user._id), refreshToken };
}

/**
 * Sign up = create a new business workspace AND its first user (the owner).
 * Both writes happen in one transaction: either both exist or neither does,
 * so we never end up with an orphan business that nobody can log in to.
 * Staff are never self-registered; owners create them (Milestone 13).
 */
// Creates the business and its owner together, in one transaction.
async function createWorkspace({ businessName, name, email, passwordHash, extra = {} }) {
  const session = await mongoose.startSession();
  let business;
  let user;
  try {
    await session.withTransaction(async () => {
      [business] = await Business.create([{ name: businessName }], { session });
      [user] = await User.create([{ business: business._id, name, email, passwordHash, role: ROLES.OWNER, ...extra }], { session });
    });
  } finally {
    await session.endSession();
  }
  const tokens = await issueSession(user);
  return { user, business, ...tokens };
}

export async function register({ businessName, name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  return createWorkspace({ businessName, name, email, passwordHash });
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');

  // Always run bcrypt, even when the email is unknown, so response time does
  // not reveal which emails are registered. Same message for both failures.
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !passwordOk) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  // Two-step verification: the password was right, now prove the email too.
  if (user.twoFactorEnabled) {
    return { requiresOtp: true, challengeToken: await otp.startChallenge(user, 'login') };
  }
  return completeLogin(user);
}

async function completeLogin(user) {
  const business = await Business.findById(user.business);
  const tokens = await issueSession(user);
  return { user, business, ...tokens };
}

export async function verifyLoginCode({ challengeToken, code }) {
  const userId = await otp.verifyChallenge(challengeToken, 'login', code);
  const user = await User.findById(userId);
  if (!user || !user.isActive) throw ApiError.forbidden('This account has been deactivated');
  return completeLogin(user);
}

export const resendCode = ({ challengeToken }) => otp.resend(challengeToken);

// ---- Forgot password ------------------------------------------------------------
// Always answers the same way, so it cannot be used to find out who has an account.
export async function forgotPassword({ email }) {
  const user = await User.findOne({ email });
  if (!user || !user.isActive || (await otp.recentlySent(user, 'reset'))) return { challengeToken: otp.makeToken() };
  return { challengeToken: await otp.startChallenge(user, 'reset') };
}

export async function resetPassword({ challengeToken, code, password }) {
  const userId = await otp.verifyChallenge(challengeToken, 'reset', code);
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !user.isActive) throw ApiError.badRequest('That code is incorrect or has expired');
  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.passwordSet = true;
  await user.save();
  // A new password signs the person out everywhere, including any live connection.
  await RefreshSession.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() });
  disconnectUser(user.id);
}

// ---- Two-step verification (turned on or off from the Account page) ---------------
export async function requestSecurityCode(userId) {
  const user = await User.findById(userId);
  return { challengeToken: await otp.startChallenge(user, 'security') };
}

export async function setTwoFactor(userId, { challengeToken, code, enabled }) {
  const verifiedFor = await otp.verifyChallenge(challengeToken, 'security', code);
  if (String(verifiedFor) !== String(userId)) throw ApiError.badRequest('That code is incorrect or has expired');
  const user = await User.findByIdAndUpdate(userId, { twoFactorEnabled: enabled }, { new: true });
  // Tell the owner of the mailbox what changed, so a change they did not make is noticed.
  // Never awaited for failure: the setting is already saved, and sendMail never throws.
  await notifySecurityChange(user, enabled);
  return { user };
}

async function notifySecurityChange(user, enabled) {
  const home = env.clientOrigins[0];
  const when = new Date().toUTCString();
  const state = enabled ? 'on' : 'off';
  const lines = enabled
    ? ['From now on, logging in with your password also needs a 6-digit code that we email to you.']
    : ['Logging in with your password no longer needs an emailed code.'];
  const footnote = `Changed at ${when}. If this was not you, open VyaparFlow and use "Forgot password" right away: it signs out every device.`;
  await sendMail({
    to: user.email,
    subject: `Two-step verification is now ${state}`,
    text: `Hello ${user.name},\n\nTwo-step verification on your VyaparFlow account is now ${state}.\n${lines[0]}\n\n${footnote}\n\nOpen VyaparFlow: ${home}\n`,
    html: buttonEmail({
      heading: `Two-step verification is now ${state}`,
      paragraphs: [`Hello ${user.name},`, `Two-step verification on your VyaparFlow account is now ${state}.`, lines[0]],
      buttonLabel: 'Go to VyaparFlow',
      buttonUrl: home,
      footnote,
    }),
  });
}

// ---- Google (through Firebase Authentication) -------------------------------------
// An account is matched by its Google id, NEVER by email alone. Otherwise someone could
// register a victim's email with a password of their own, wait for the victim to press
// "Continue with Google", and share the account. The only ways to attach Google are to
// create the account with Google, or to link it from inside a logged-in session.
export async function googleLogin({ idToken }) {
  const google = await verifyGoogleIdToken(idToken);
  const user = await User.findOne({ googleId: google.sub });
  if (!user) {
    if (await User.exists({ email: google.email })) {
      throw ApiError.conflict('This email already has a VyaparFlow account with a password. Log in with your password, then connect Google from Account settings.', { code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    }
    throw new ApiError(404, 'No VyaparFlow account uses this Google email yet', { code: 'NO_ACCOUNT', email: google.email, name: google.name });
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');
  return completeLogin(user);
}

export async function googleRegister({ idToken, businessName }) {
  const google = await verifyGoogleIdToken(idToken);
  if (await User.exists({ $or: [{ googleId: google.sub }, { email: google.email }] })) {
    throw ApiError.conflict('An account with this email already exists. Try logging in instead.', { code: 'EMAIL_EXISTS' });
  }
  const name = (google.name || google.email.split('@')[0]).trim().slice(0, 80).padEnd(2, ' ');
  // Nobody knows this password. Choosing one later is done through "Forgot password".
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('base64url'), BCRYPT_ROUNDS);
  return createWorkspace({ businessName, name: name.trim().length >= 2 ? name.trim() : 'Owner', email: google.email, passwordHash, extra: { googleId: google.sub, passwordSet: false } });
}

export async function googleLink(userId, { idToken }) {
  const google = await verifyGoogleIdToken(idToken);
  const user = await User.findById(userId);
  if (google.email !== user.email) throw ApiError.badRequest(`Choose the Google account that uses ${user.email}`);
  const owner = await User.findOne({ googleId: google.sub });
  if (owner && owner.id !== user.id) throw ApiError.conflict('That Google account is already connected to another VyaparFlow account');
  user.googleId = google.sub;
  await user.save();
  return { user };
}

/**
 * Refresh-token rotation: every refresh revokes the old token and issues a new
 * one. If an already-revoked token is presented again, someone may have stolen
 * it, so we revoke ALL of that user's sessions (forces a fresh login).
 */
export async function refresh(token) {
  if (!token) throw ApiError.unauthorized('No refresh token');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const session = await RefreshSession.findOne({ jti: payload.jti });
  if (!session) throw ApiError.unauthorized('Session not found');

  if (session.revokedAt) {
    await RefreshSession.updateMany(
      { user: session.user, revokedAt: null },
      { revokedAt: new Date() }
    );
    throw ApiError.unauthorized('Session expired, please log in again');
  }

  const user = await User.findById(session.user);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or deactivated');

  // Atomic "claim": if two requests race with the same token, only one wins.
  const claimed = await RefreshSession.findOneAndUpdate(
    { _id: session._id, revokedAt: null },
    { revokedAt: new Date() }
  );
  if (!claimed) throw ApiError.unauthorized('Session already refreshed');

  const business = await Business.findById(user.business);
  const tokens = await issueSession(user);
  return { user, business, ...tokens };
}

// Idempotent: logging out with a missing or invalid token is not an error.
export async function logout(token) {
  if (!token) return;
  try {
    const { jti } = verifyRefreshToken(token);
    await RefreshSession.updateOne({ jti, revokedAt: null }, { revokedAt: new Date() });
  } catch {
    // Expired or malformed token: nothing to revoke.
  }
}

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  const business = await Business.findById(user.business);
  return { user, business };
}
