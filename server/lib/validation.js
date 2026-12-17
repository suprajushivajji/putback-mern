const { z } = require('zod')

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const error = new Error('Invalid input')
      error.statusCode = 400
      error.code = 'VALIDATION_ERROR'
      error.details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }))
      return next(error)
    }
    req.validatedBody = result.data
    next()
  }
}

module.exports = { validate, z }
