import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Pin the algorithm on both sign and verify so a forged token cannot pick a
// weaker one (the classic "alg: none" attack).
const ALGORITHM = 'HS256';

// Access token: short-lived, sent in the Authorization header, kept in memory
// on the client. It only carries the user id (`sub`). Role and business are
// always re-read from the database, so a demoted or deactivated user loses
// access immediately instead of when the token expires.
export const signAccessToken = (userId) =>
  jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: String(userId),
    expiresIn: env.JWT_ACCESS_EXPIRES,
    algorithm: ALGORITHM,
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: [ALGORITHM] });

// Refresh token: long-lived, httpOnly cookie. `jti` (token id) links it to a
// RefreshSession row so we can revoke it.
export const signRefreshToken = (userId, jti, ttlSeconds) =>
  jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: String(userId),
    jwtid: jti,
    expiresIn: ttlSeconds,
    algorithm: ALGORITHM,
  });

export const verifyRefreshToken = (token) =>
  jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: [ALGORITHM] });
