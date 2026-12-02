/**
 * @file server/utils/asyncHandler.js
 * @description Express route wrapper that forwards rejected promises from async
 * controllers directly to Express's central error-handling middleware.
 */

/**
 * Wrap an async Express handler so uncaught rejections pass to next(err).
 *
 * @param {Function} fn - Async controller function (req, res, next).
 * @returns {Function} Wrapped Express middleware function.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
