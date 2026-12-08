'use strict';

function globalErrorHandler(err, req, res, _next) {
  const isDev = process.env.NODE_ENV === 'development';
  
  // Log error server-side (without sensitive data)
  console.error('[error]', err.name, err.message);

  // Known operational errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err.code === '23505') { // PostgreSQL unique violation
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }

  if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
    return res.status(503).json({ success: false, message: 'Service temporarily unavailable. Please try again later.' });
  }

  // Generic 500
  res.status(500).json({
    success: false,
    message: 'An unexpected error occurred. Please try again.',
    ...(isDev && { detail: err.message })
  });
}

module.exports = { globalErrorHandler };
