const { sendError } = require('../utils/auth');

// Mount after all routes: answers anything no route handled.
function notFound(req, res) {
  return sendError(res, 404, `Cannot ${req.method} ${req.baseUrl}${req.path}`);
}

// Mount last. Express recognises error handlers by their four arguments.
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Request body is not valid JSON.');
  }
  // Express: a badly encoded URL, such as /api/projects/%zz.
  if (err instanceof URIError && err.status === 400) {
    return sendError(res, 400, 'The URL is not valid.');
  }
  if (err.name === 'ValidationError') return sendError(res, 400, err.message);
  // Mongoose: a value of the wrong type, such as an object for a text field.
  if (err.name === 'CastError') return sendError(res, 400, `Invalid value for "${err.path}".`);

  // Express marks errors caused by the client, such as an oversized body, as
  // safe to show. Everything else may contain internal details.
  if (err.expose && err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, err.message);
  }

  console.error(err);
  return sendError(res, 500, 'Something went wrong. Please try again.');
}

module.exports = { notFound, errorHandler };
