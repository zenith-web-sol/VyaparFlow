import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Step 1 - authentication: who is calling?
// Verifies the Bearer token, then loads the user from the database so that
// role, business and isActive are always current (never trusted from the token).
// Sets req.user = { id, business, role, name, email }.
export const protect = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired access token');
  }

  const user = await User.findById(payload.sub).select('business role isActive name email').lean();
  if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or deactivated');

  req.user = {
    id: user._id.toString(),
    business: user.business, // the ONLY source of tenant scoping for every later query
    role: user.role,
    name: user.name,
    email: user.email,
  };
  next();
});

// Step 2 - authorization: is this user allowed to do this?
// Use after protect: router.delete('/:id', protect, authorize('owner'), handler)
export const authorize =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!allowedRoles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
