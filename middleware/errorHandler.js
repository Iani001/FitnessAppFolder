/**
 * Error handling middleware for Express
 * @param {Error} err - The error object
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {NextFunction} next - Express next function
 */
module.exports = (err, req, res, next) => {
  // Log the error stack trace for debugging
  console.error('[Error Handler]', err.stack);

  // Default error response
  const errorResponse = {
    error: {
      message: err.message || 'Internal Server Error',
      code: err.code || 'INTERNAL_ERROR',
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method
    }
  };

  // Include stack trace in development environment
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = err.stack;
  }

  // Handle specific error types
  if (err.name === 'ValidationError') {
    // Mongoose or Joi validation error
    return res.status(400).json({
      ...errorResponse,
      error: {
        ...errorResponse.error,
        message: 'Validation Error',
        code: 'VALIDATION_ERROR',
        details: err.errors || err.details
      }
    });
  }

  if (err.name === 'UnauthorizedError') {
    // JWT authentication error
    return res.status(401).json({
      ...errorResponse,
      error: {
        ...errorResponse.error,
        message: 'Invalid or expired token',
        code: 'AUTHENTICATION_ERROR'
      }
    });
  }

  if (err.code === '23505') {
    // PostgreSQL unique violation error
    return res.status(409).json({
      ...errorResponse,
      error: {
        ...errorResponse.error,
        message: 'Duplicate entry - resource already exists',
        code: 'DUPLICATE_RESOURCE'
      }
    });
  }

  // Handle custom error status codes
  const statusCode = err.statusCode || 500;
  
  // Send the error response
  res.status(statusCode).json(errorResponse);
};