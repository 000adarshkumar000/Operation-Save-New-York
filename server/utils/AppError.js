/**
 * @file server/utils/AppError.js
 * @description Custom operational error class carrying HTTP status codes and
 * optional structured error details for the central error middleware.
 */

class AppError extends Error {
  /**
   * Create a structured operational error.
   *
   * @param {string} message - Human-readable error description.
   * @param {number} [statusCode=500] - HTTP status code to return to the client.
   * @param {Array<object>|null} [details=null] - Optional validation or conflict details.
   */
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
