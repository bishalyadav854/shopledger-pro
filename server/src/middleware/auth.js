import { verifyAccessToken } from '../utils/tokens.js';
import { ApiError } from '../utils/ApiError.js';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Verifies the JWT access token and attaches the user to req.user
export const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Not authorized, no token provided');
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyAccessToken(token);

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Not authorized, user not found or inactive');
  }

  req.user = user;
  req.user.isPlatformAdmin = env.platformAdminEmails.includes(String(user.email).toLowerCase());
  next();
});

// Restricts a route to specific roles, e.g. authorize('admin', 'manager')
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw new ApiError(403, 'You do not have permission to perform this action');
  }
  next();
};

// Only the owners of ShopLedger itself (PLATFORM_ADMIN_EMAILS) can review bank-transfer payments.
export const platformAdminOnly = (req, res, next) => {
  if (!req.user?.isPlatformAdmin) {
    throw new ApiError(403, 'Platform administrators only');
  }
  next();
};
