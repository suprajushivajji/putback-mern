const express = require('express')
const Audit = require('../models/Audit')
const Change = require('../models/Change')
const { requireAuth, requireRole, httpError } = require('../auth/middleware')

const router = express.Router()

router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const page = Math.min(Math.max(Number(req.query.page) || 1, 1), 10000)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const query = {}
    if (req.query.changeId) query.changeId = req.query.changeId
    if (req.query.action) query.action = req.query.action
    if (req.user.role !== 'team_lead') {
      const ownedChanges = await Change.find({ owner: req.user._id }).select('_id')
      query.changeId = { $in: ownedChanges.map((change) => change._id) }
    }
    const [entries, total] = await Promise.all([
      Audit.find(query)
        .populate('actor', 'fullName email role')
        .populate('changeId', 'title target')
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Audit.countDocuments(query),
    ])
    res.json({
      success: true,
      data: entries,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
