const express = require('express')
const mongoose = require('mongoose')
const { version } = require('../../package.json')

const router = express.Router()

router.get('/', (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1

  res.status(200).json({
    success: true,
    data: {
      status: isDatabaseConnected ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      version,
      database: isDatabaseConnected ? 'connected' : 'disconnected',
    },
  })
})

module.exports = router
