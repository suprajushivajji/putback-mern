require('dotenv').config()

const cors = require('cors')
const express = require('express')
const rateLimit = require('express-rate-limit')
const helmet = require('helmet')
const healthRouter = require('./routes/health')
const { errorHandler, notFoundHandler } = require('./lib/errorHandler')

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: process.env.CLIENT_URL || false,
    credentials: true,
  }),
)
app.use(
  rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
    limit: Number(process.env.RATE_LIMIT_MAX) || 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }),
)
app.use(express.json({ limit: '10kb' }))
app.use('/api/health', healthRouter)
app.use(notFoundHandler)
app.use(errorHandler)

module.exports = app
