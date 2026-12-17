const { verifyAccessToken } = require('./jwt')
const User = require('../models/User')

function httpError(statusCode, code, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      throw httpError(401, 'UNAUTHORIZED', 'Authentication required')
    }
    const payload = verifyAccessToken(header.slice(7))
    const user = await User.findById(payload.userId).select('+password')
    if (!user) throw httpError(401, 'UNAUTHORIZED', 'Invalid or expired token')
    req.user = user
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(httpError(401, 'UNAUTHORIZED', 'Invalid or expired token'))
    }
    next(error)
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(httpError(403, 'FORBIDDEN', 'Insufficient permissions'))
    }
    next()
  }
}

async function requireChangeOwner(req, res, next) {
  const Change = require('../models/Change')
  try {
    const change = await Change.findById(req.params.id)
    if (!change) throw httpError(404, 'NOT_FOUND', 'Change not found')
    if (req.user.role !== 'team_lead' && change.owner.toString() !== req.user.id) {
      throw httpError(403, 'FORBIDDEN', 'You can only access changes you own')
    }
    req.change = change
    next()
  } catch (error) {
    next(error)
  }
}

module.exports = { requireAuth, requireRole, requireChangeOwner, httpError }
