class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, _req, res, _next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded file exceeds the maximum allowed size.' });
  }

  if (err && err.name === 'MulterError') {
    return res.status(400).json({ error: err.message || 'File upload error.' });
  }

  if (err && String(err.message || '').includes('UNIQUE constraint failed')) {
    return res.status(409).json({ error: 'A record with the same unique value already exists.' });
  }

  if (err && String(err.message || '').includes('FOREIGN KEY constraint failed')) {
    return res.status(400).json({ error: 'Invalid reference to a related record.' });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode >= 500 ? 'Internal server error' : err.message;

  if (statusCode >= 500) {
    console.error('[API Error]', err);
  }

  const payload = { error: message };
  if (err.details) payload.details = err.details;
  res.status(statusCode).json(payload);
}

module.exports = { AppError, asyncHandler, notFoundHandler, errorHandler };
