/**
 * @file server/middleware/errorHandler.js
 * @description Central Express error-handling and 404 middleware returning
 * clean, consistent JSON payloads without leaking stack traces in production.
 */

const AppError = require('../utils/AppError');
const config = require('../config/env');

/**
 * Catch unmatched API routes and forward a 404 AppError.
 *
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} _res - Express response object.
 * @param {import('express').NextFunction} next - Next middleware callback.
 * @returns {void}
 */
function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Global error formatter handling Mongoose, JWT, and operational AppErrors.
 *
 * @param {Error & { statusCode?: number, code?: number, details?: Array }} err - Thrown error.
 * @param {import('express').Request} _req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @param {import('express').NextFunction} _next - Express next callback.
 * @returns {void}
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  // Normalize common Mongoose errors into user-friendly 400/404 responses.
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for "${err.path}".`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = details[0]?.message || 'Validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `A record with that ${duplicateField} already exists.`;
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(config.nodeEnv === 'development' && statusCode >= 500
      ? { stack: err.stack }
      : {}),
  });
}

module.exports = { notFoundHandler, errorHandler };
