/**
 * @file server/middleware/validate.js
 * @description Express-validator result aggregator that converts field validation
 * errors into a consistent 400 AppError response.
 */

const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Inspect express-validator results on req and fail fast with structured field
 * errors if any validation rule did not pass.
 *
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} _res - Express response object.
 * @param {import('express').NextFunction} next - Next middleware callback.
 * @returns {void}
 */
function handleValidation(req, _res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const formatted = errors.array().map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new AppError(formatted[0].message, 400, formatted));
}

module.exports = handleValidation;
