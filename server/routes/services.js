const express = require('express')
const InfrastructureService = require('../models/InfrastructureService')

const router = express.Router()

router.get('/', async (req, res, next) => {
  try {
    const services = await InfrastructureService.find({ active: true }).sort({ name: 1 })
    res.json({ success: true, data: services })
  } catch (error) {
    next(error)
  }
})

router.get('/:key', async (req, res, next) => {
  try {
    const service = await InfrastructureService.findOne({ key: req.params.key, active: true })
    if (!service) {
      const error = new Error('Service not found')
      error.statusCode = 404
      error.code = 'NOT_FOUND'
      throw error
    }
    res.json({ success: true, data: service })
  } catch (error) {
    next(error)
  }
})

router.get('/:key/health', async (req, res, next) => {
  try {
    const service = await InfrastructureService.findOne({ key: req.params.key, active: true })
    if (!service) {
      const error = new Error('Service not found')
      error.statusCode = 404
      error.code = 'NOT_FOUND'
      throw error
    }
    res.json({
      success: true,
      data: { target: service.target, state: service.state, timestamp: new Date().toISOString() },
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
