function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`)
  error.statusCode = 404
  error.code = 'NOT_FOUND'
  next(error)
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500
  const code = error.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR')
  const message =
    status === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : error.message

  if (status === 500) {
    console.error(error)
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(error.details ? { details: error.details } : {}),
    },
  })
}

module.exports = { errorHandler, notFoundHandler }
