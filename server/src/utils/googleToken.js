import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

// Verifies the ID token that Firebase Authentication gives the browser after
// "Continue with Google". No secret is needed: Google publishes the public keys that
// signed it. We check the signature, the project (audience and issuer), the expiry,
// that the sign-in really was Google, and that Google verified the email.
const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cache = { keys: null, until: 0 };
let source = async () => {
  const response = await fetch(CERTS_URL, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`certificate request answered ${response.status}`);
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  return { keys: await response.json(), maxAge };
};

// Tests replace the key source so no network is needed.
export function setCertSourceForTests(fn) {
  source = fn;
  cache = { keys: null, until: 0 };
}

async function getKeys(forceRefresh = false) {
  if (!forceRefresh && cache.keys && Date.now() < cache.until) return cache.keys;
  const { keys, maxAge } = await source();
  cache = { keys, until: Date.now() + maxAge * 1000 };
  return keys;
}

export async function verifyGoogleIdToken(idToken) {
  const projectId = env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new ApiError(503, 'Google sign-in is not set up on this server');

  const invalid = () => ApiError.unauthorized('Google sign-in could not be verified. Please try again.');
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded?.header?.kid) throw invalid();

  let keys;
  try {
    keys = await getKeys();
    if (!keys[decoded.header.kid]) keys = await getKeys(true); // Google may have rotated its keys
  } catch (error) {
    console.error('Could not load Google signing keys:', error.message);
    throw new ApiError(503, 'Google sign-in is unavailable right now. Please try again.');
  }
  const key = keys[decoded.header.kid];
  if (!key) throw invalid();

  let payload;
  try {
    payload = jwt.verify(idToken, key, { algorithms: ['RS256'], audience: projectId, issuer: `https://securetoken.google.com/${projectId}` });
  } catch {
    throw invalid();
  }
  if (!payload.sub || payload.firebase?.sign_in_provider !== 'google.com') throw invalid();
  if (!payload.email || payload.email_verified !== true) throw ApiError.badRequest('Your Google account has no verified email address');
  return { sub: payload.sub, email: String(payload.email).toLowerCase(), name: typeof payload.name === 'string' ? payload.name : '' };
}
