const AppError = require('../utils/AppError');

/**
 * Maps common MySQL driver errors to clean HTTP responses.
 */
function mapMySqlError(err) {
  switch (err.code) {
    case 'ER_DUP_ENTRY':
      return { statusCode: 409, message: 'Duplicate record violates a unique constraint.' };
    case 'ER_NO_REFERENCED_ROW_2':
    case 'ER_NO_REFERENCED_ROW':
      return { statusCode: 400, message: 'Referenced foreign key record does not exist.' };
    case 'ER_ROW_IS_REFERENCED_2':
    case 'ER_ROW_IS_REFERENCED':
      return {
        statusCode: 409,
        message: 'Cannot delete or modify record because other records reference it.'
      };
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return { statusCode: 400, message: 'Input value violates a database check constraint.' };
    case 'ER_BAD_FIELD_ERROR':
      return { statusCode: 500, message: 'Database query error.' };
    case 'ECONNREFUSED':
    case 'PROTOCOL_CONNECTION_LOST':
      return { statusCode: 503, message: 'Database connection unavailable.' };
    default:
      return null;
  }
}

/**
 * Handles unmatched routes with a 404 JSON payload.
 */
function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Global Express error-handling middleware.
 */
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {})
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.'
    });
  }

  const mapped = mapMySqlError(err);
  if (mapped) {
    return res.status(mapped.statusCode).json({
      success: false,
      message: mapped.message
    });
  }

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    console.error('[Unhandled Error]', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
    ...(isDev ? { error: err.message } : {})
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
