import multer from 'multer';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Each room image must be 5 MB or smaller.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'You can upload up to 6 images per room.';
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const fieldErrors = Object.values(err.errors || {}).map((e) => e.message);
    message = fieldErrors[0] || 'Validation failed';
    details = fieldErrors;
  } else if (err.code === 11000) {
    statusCode = 409;
    const dupField = Object.keys(err.keyPattern || {})[0] || 'record';
    if (dupField === 'email') {
      message = 'An account with this email address already exists.';
    } else if (dupField === 'roomNumber') {
      message = 'A room with this room number already exists.';
    } else {
      message = `Duplicate value for ${dupField}.`;
    }
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier for ${err.path || 'resource'}.`;
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[HotelPro Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  });
}
