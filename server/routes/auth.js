const express = require('express')
const { z, validate } = require('../lib/validation')
const User = require('../models/User')
const { signAccessToken } = require('../auth/jwt')
const { requireAuth, httpError } = require('../auth/middleware')

const router = express.Router()

const passwordSchema = z
  .string()
  .min(8)
  .regex(/[A-Z]/, 'Must contain an uppercase letter')
  .regex(/[a-z]/, 'Must contain a lowercase letter')
  .regex(/[0-9]/, 'Must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Must contain a special character')

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.email().toLowerCase(),
  password: passwordSchema,
  role: z.enum(['engineer', 'team_lead']).optional(),
})

const loginSchema = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1),
})

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const existing = await User.findOne({ email: req.validatedBody.email })
    if (existing) throw httpError(409, 'CONFLICT', 'Email is already registered')
    const user = await User.create(req.validatedBody)
    res.status(201).json({
      success: true,
      data: {
        user: user.toJSON(),
        token: signAccessToken(user),
      },
    })
  } catch (error) {
    if (error.code === 11000) {
      return next(httpError(409, 'CONFLICT', 'Email is already registered'))
    }
    next(error)
  }
})

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.validatedBody.email }).select('+password')
    if (!user || !(await user.comparePassword(req.validatedBody.password))) {
      throw httpError(401, 'UNAUTHORIZED', 'Invalid email or password')
    }
    res.json({
      success: true,
      data: { user: user.toJSON(), token: signAccessToken(user) },
    })
  } catch (error) {
    next(error)
  }
})

router.post('/refresh', requireAuth, (req, res) => {
  res.json({ success: true, data: { token: signAccessToken(req.user) } })
})

router.post('/logout', requireAuth, (req, res) => {
  res.json({ success: true, data: { message: 'Logged out successfully' } })
})

module.exports = router
