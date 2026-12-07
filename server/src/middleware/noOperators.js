import { ApiError } from '../utils/ApiError.js';

// NoSQL operator injection guard.
//
// MongoDB treats an object like { "$ne": null } as an operator, not a value. If a
// request such as  POST /auth/login  {"email": {"$ne": null}}  reached a query
// untouched, it would match every user. Our validators already require strings,
// numbers and ids, so this is a second line of defence: any request that carries a
// key starting with "$" or containing "." (in the body, query string or URL
// parameters) is refused outright with 400, before any route code runs.
const bad = (key) => key.startsWith('$') || key.includes('.');

function findBadKey(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 10) return null;
  for (const key of Object.keys(value)) {
    if (bad(key)) return key;
    const inner = findBadKey(value[key], depth + 1);
    if (inner) return inner;
  }
  return null;
}

export function noOperators(req, res, next) {
  const key = findBadKey(req.body) ?? findBadKey(req.query) ?? findBadKey(req.params);
  if (key) return next(ApiError.badRequest('Request contains characters that are not allowed'));
  return next();
}
