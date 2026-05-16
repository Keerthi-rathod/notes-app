function notFound(req, res) {
  res.status(404).json({ message: `Route ${req.method} ${req.path} not found` });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('Unhandled error:', err);
  }
  res.status(status).json({
    message: err.message || 'Internal server error',
    ...(err.code ? { code: err.code } : {}),
  });
}

module.exports = { notFound, errorHandler };
