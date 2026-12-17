const express = require('express')
const Change = require('../models/Change')
const Verification = require('../models/Verification')
const Audit = require('../models/Audit')
const { requireAuth, httpError } = require('../auth/middleware')

const router = express.Router()
router.use(requireAuth)

function scopeFor(req) {
  return req.user.role === 'team_lead' ? {} : { owner: req.user._id }
}

function activeScope(req) {
  return {
    ...scopeFor(req),
    status: { $in: ['pending', 'active', 'overdue'] },
  }
}

router.get('/summary', async (req, res, next) => {
  try {
    const scope = scopeFor(req)
    const now = new Date()
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const [
      total,
      active,
      due,
      overdue,
      verified,
      unverified,
      pendingExtensions,
      verifications,
      closedChanges,
    ] = await Promise.all([
      Change.countDocuments(scope),
      Change.countDocuments({ ...scope, status: { $in: ['pending', 'active', 'overdue'] } }),
      Change.countDocuments({
        ...scope,
        status: { $in: ['pending', 'active'] },
        expiresAt: { $gte: now, $lte: in24Hours },
      }),
      Change.countDocuments({
        ...scope,
        status: { $in: ['pending', 'active', 'overdue'] },
        expiresAt: { $lt: now },
      }),
      Change.countDocuments({ ...scope, status: 'closed_verified' }),
      Change.countDocuments({ ...scope, status: 'closed_unverified' }),
      Change.countDocuments({
        ...scope,
        'extensionRequests.status': 'pending',
      }),
      Verification.find(
        req.user.role === 'team_lead'
          ? {}
          : { changeId: { $in: await Change.find(scope).distinct('_id') } },
      ).select('passed'),
      Change.find({
        ...scope,
        status: { $in: ['closed_verified', 'closed_unverified'] },
        closedAt: { $ne: null },
      }).select('requestedAt closedAt'),
    ])

    const passed = verifications.filter((verification) => verification.passed).length
    const successRate = verifications.length
      ? Math.round((passed / verifications.length) * 1000) / 10
      : 0
    const durations = closedChanges
      .map((change) => Math.max(0, change.closedAt - change.requestedAt))
      .filter((duration) => Number.isFinite(duration))
    const averageClosureDurationMs = durations.length
      ? durations.reduce((sum, duration) => sum + duration, 0) / durations.length
      : 0

    res.json({
      success: true,
      data: {
        totalChanges: total,
        activeChanges: active,
        dueWithin24Hours: due,
        overdueChanges: overdue,
        verifiedClosures: verified,
        unverifiedClosures: unverified,
        pendingExtensionRequests: pendingExtensions,
        verificationSuccessRate: successRate,
        averageClosureDurationHours: averageClosureDurationMs
          ? Math.round((averageClosureDurationMs / 3600000) * 10) / 10
          : 0,
      },
      meta: {
        definitions: {
          activeChanges: 'pending, active or overdue status',
          overdueChanges: 'active status with expiresAt before now',
          dueWithin24Hours: 'active status and expiresAt within the next 24 hours',
          verifiedClosures: 'status is closed_verified',
          unverifiedClosures: 'status is closed_unverified',
          verificationSuccessRate: 'passed verification records divided by all verification records',
          averageClosureDurationHours: 'closedAt minus requestedAt for closed records with both timestamps',
        },
      },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/trends', async (req, res, next) => {
  try {
    const scope = scopeFor(req)
    const now = new Date()
    const trends = {}
    for (const days of [7, 14, 30]) {
      const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
      const [created, verified, unverified] = await Promise.all([
        Change.countDocuments({ ...scope, requestedAt: { $gte: start, $lte: now } }),
        Change.countDocuments({
          ...scope,
          status: 'closed_verified',
          closedAt: { $gte: start, $lte: now },
        }),
        Change.countDocuments({
          ...scope,
          status: 'closed_unverified',
          closedAt: { $gte: start, $lte: now },
        }),
      ])
      trends[`${days}d`] = { created, verified, unverified }
    }
    res.json({ success: true, data: trends })
  } catch (error) {
    next(error)
  }
})

router.get('/risk-distribution', async (req, res, next) => {
  try {
    const scope = scopeFor(req)
    const distribution = await Change.aggregate([
      { $match: scope },
      {
        $group: {
          _id: { $ifNull: ['$riskLevel', 'medium'] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ])
    res.json({
      success: true,
      data: distribution.map((item) => ({ riskLevel: item._id, count: item.count })),
    })
  } catch (error) {
    next(error)
  }
})

router.get('/upcoming-expiries', async (req, res, next) => {
  try {
    const now = new Date()
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100)
    const changes = await Change.find({
      ...activeScope(req),
      expiresAt: { $gte: now },
    })
      .populate('owner', 'fullName email role')
      .sort({ expiresAt: 1 })
      .limit(limit)
      .select('title target status expiresAt riskLevel owner')
    res.json({ success: true, data: changes })
  } catch (error) {
    next(error)
  }
})

router.get('/recent-activity', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const scope = scopeFor(req)
    const ownedChangeIds =
      req.user.role === 'team_lead'
        ? null
        : await Change.find(scope).distinct('_id')
    const auditQuery =
      req.user.role === 'team_lead'
        ? {}
        : { changeId: { $in: ownedChangeIds } }
    const verificationQuery =
      req.user.role === 'team_lead'
        ? {}
        : { changeId: { $in: ownedChangeIds } }
    const [audits, verifications] = await Promise.all([
      Audit.find(auditQuery)
        .populate('actor', 'fullName email role')
        .populate('changeId', 'title target')
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean(),
      Verification.find(verificationQuery)
        .populate('actor', 'fullName email role')
        .populate('changeId', 'title target')
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean(),
    ])
    const activity = [
      ...audits.map((item) => ({ type: 'audit', timestamp: item.timestamp, ...item })),
      ...verifications.map((item) => ({ type: 'verification', timestamp: item.timestamp, ...item })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit)
    res.json({ success: true, data: activity })
  } catch (error) {
    next(error)
  }
})

router.get('/service-breakdown', async (req, res, next) => {
  try {
    const scope = scopeFor(req)
    const breakdown = await Change.aggregate([
      { $match: scope },
      {
        $group: {
          _id: '$target',
          total: { $sum: 1 },
          active: {
            $sum: {
              $cond: [
                { $in: ['$status', ['pending', 'active', 'overdue']] },
                1,
                0,
              ],
            },
          },
          verified: {
            $sum: { $cond: [{ $eq: ['$status', 'closed_verified'] }, 1, 0] },
          },
          unverified: {
            $sum: { $cond: [{ $eq: ['$status', 'closed_unverified'] }, 1, 0] },
          },
        },
      },
      { $sort: { total: -1 } },
    ])
    res.json({
      success: true,
      data: breakdown.map((item) => ({
        serviceKey: item._id,
        total: item.total,
        active: item.active,
        verified: item.verified,
        unverified: item.unverified,
      })),
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
