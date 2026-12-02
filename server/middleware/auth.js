/**
 * @file server/middleware/auth.js
 * @description JWT authentication and Role-Based Access Control (RBAC)
 * middleware protecting private API routes.
 */

const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verify the Bearer JWT token from the Authorization header and attach the
 * active user record to req.user.
 *
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} _res - Express response object.
 * @param {import('express').NextFunction} next - Next middleware callback.
 * @returns {Promise<void>}
 */
const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token missing.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, config.jwtSecret);
  } catch (_err) {
    throw new AppError('Invalid or expired session token.', 401);
  }

  // Re-fetch user from DB so role changes, team assignments, or deletions take effect immediately.
  const user = await User.findById(decoded.id).populate('teamId', 'name type status');
  if (!user) {
    throw new AppError('User account no longer exists.', 401);
  }

  req.user = user;
  next();
});

/**
 * Restrict route access to users whose role is included in allowedRoles.
 *
 * @param {...string} allowedRoles - Permitted role identifiers (e.g., 'coordinator').
 * @returns {Function} Express middleware enforcing role authorization.
 */
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied: role "${req.user.role}" cannot perform this action.`,
          403
        )
      );
    }

    return next();
  };
}

module.exports = { protect, authorizeRoles };
