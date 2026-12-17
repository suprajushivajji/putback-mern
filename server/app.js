require('dotenv').config({ quiet: true })

const cors = require('cors')
const express = require('express')
const { rateLimit } = require('express-rate-limit')
const helmet = require('helmet')
const healthRouter = require('./routes/health')
const authRouter = require('./routes/auth')
const changesRouter = require('./routes/changes')
const extensionsRouter = require('./routes/extensions')
const auditRouter = require('./routes/audit')
const servicesRouter = require('./routes/services')
const demoRouter = require('./routes/demo')
const verificationsRouter = require('./routes/verifications')
const dashboardRouter = require('./routes/dashboard')
const aiRouter = require('./routes/ai')
const { errorHandler, notFoundHandler } = require('./lib/errorHandler')
const mountClientApp = require('./lib/frontend')

const app = express()

const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS)
app.set(
  'trust proxy',
  Number.isInteger(trustProxyHops) && trustProxyHops >= 1 && trustProxyHops <= 5
    ? trustProxyHops
    : false,
)

app.use(helmet())
app.use(
  cors({
    origin: process.env.CLIENT_URL
      ? process.env.CLIENT_URL.split(',').map((origin) => origin.trim())
      : false,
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
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    const sanitize = (value) => {
      if (typeof value === 'string') return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      if (Array.isArray(value)) return value.map(sanitize)
      if (value && typeof value === 'object') {
        Object.keys(value).forEach((key) => {
          value[key] = sanitize(value[key])
        })
      }
      return value
    }
    req.body = sanitize(req.body)
  }
  next()
})
app.use('/api/health', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/changes', changesRouter)
app.use('/api/extensions', extensionsRouter)
app.use('/api/audit', auditRouter)
app.use('/api/services', servicesRouter)
app.use('/api/demo', demoRouter)
app.use('/api/verifications', verificationsRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/ai', aiRouter)
mountClientApp(app)
app.use(notFoundHandler)
app.use(errorHandler)

module.exports = app
