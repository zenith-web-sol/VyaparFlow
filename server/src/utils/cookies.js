import { env } from '../config/env.js';
import { parseDuration } from './duration.js';

export const REFRESH_COOKIE = 'vf_refresh';

// httpOnly: JavaScript cannot read it, so XSS cannot steal it.
// path: the browser only sends it to /api/auth/*, not to every API call.
// Production: the frontend (Vercel) and API (Render) are on different sites,
// so the cookie must be SameSite=None + Secure. Locally, localhost:5173 and
// localhost:5000 count as the same site, so Lax works.
const baseOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'none' : 'lax',
  path: '/api/auth',
};

export function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    ...baseOptions,
    maxAge: parseDuration(env.JWT_REFRESH_EXPIRES),
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, baseOptions);
}
