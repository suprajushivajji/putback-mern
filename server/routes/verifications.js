const express = require('express')
const Verification = require('../models/Verification')
const Change = require('../models/Change')
const { requireAuth, requireRole } = require('../auth/middleware')

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const page = Math.min(Math.max(Number(req.query.page) || 1, 1), 10000)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const query = {}
    if (req.query.changeId) query.changeId = req.query.changeId
    if (req.query.passed !== undefined) query.passed = req.query.passed === 'true'
    if (req.user.role !== 'team_lead') {
      const owned = await Change.find({ owner: req.user._id }).select('_id')
      query.changeId = { $in: owned.map((change) => change._id) }
    }
    const [attempts, total] = await Promise.all([
      Verification.find(query)
        .populate('actor', 'fullName email role')
        .populate('changeId', 'title target status')
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Verification.countDocuments(query),
    ])
    res.json({
      success: true,
      data: attempts,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
