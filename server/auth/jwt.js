const jwt = require('jsonwebtoken')

function signAccessToken(user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required')
  return jwt.sign(
    { userId: user.id || user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRY || '15m' },
  )
}

function verifyAccessToken(token) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required')
  return jwt.verify(token, process.env.JWT_SECRET)
}

module.exports = { signAccessToken, verifyAccessToken }
