import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Factory so the same settings can be reused (and tested with tiny limits).
export const makeLimiter = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, message },
  });

// Under test, the app's limiters are switched off so a test file that makes
// many requests does not trip them. The limiter logic itself is tested
// directly through makeLimiter in tests/middleware.test.js.
const passthrough = (req, res, next) => next();
const build = (options) => (env.NODE_ENV === 'test' ? passthrough : makeLimiter(options));

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Whole API.
export const apiLimiter = build({
  windowMs: FIFTEEN_MINUTES,
  limit: 300,
  message: 'Too many requests, please try again later',
});

// Login and register: strict, to slow down password guessing.
export const authLimiter = build({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  message: 'Too many attempts, please try again in a few minutes',
});

// Login only: counts FAILED attempts per IP + email pair, so guessing one account's
// password is slow, while one person typing a wrong password cannot lock the real
// owner out from a different network. Successful logins are not counted.
export const makeLoginLimiter = ({ windowMs, limit }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${req.ip}|${String(req.body?.email ?? '').toLowerCase().slice(0, 254)}`,
    message: { success: false, message: 'Too many failed attempts for this account, please try again in a few minutes' },
  });
export const loginLimiter = env.NODE_ENV === 'test' ? passthrough : makeLoginLimiter({ windowMs: FIFTEEN_MINUTES, limit: 8 });

// Silent token refresh happens on every page load, so it gets more room.
export const refreshLimiter = build({
  windowMs: FIFTEEN_MINUTES,
  limit: 100,
  message: 'Too many refresh attempts, please try again shortly',
});
