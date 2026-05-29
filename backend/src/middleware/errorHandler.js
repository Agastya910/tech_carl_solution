// 404 handler: turns unmatched routes into a Not Found error passed to the
// central error handler below.
const notFound = (req, res, next) => {
  const err = new Error('Route Not Found');
  err.status = 404;
  next(err);
};

// Central Express error-handling middleware. Must be registered AFTER the
// routes and keep the 4-arg signature so Express recognizes it as an error
// handler. Returns a clean JSON shape and avoids leaking stack traces.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ error: err.message || 'Internal Server Error' });
};

module.exports = { notFound, errorHandler };
