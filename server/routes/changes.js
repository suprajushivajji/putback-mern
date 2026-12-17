const express = require('express')
const mongoose = require('mongoose')
const { z, validate } = require('../lib/validation')
const Change = require('../models/Change')
const Audit = require('../models/Audit')
const InfrastructureService = require('../models/InfrastructureService')
const Verification = require('../models/Verification')
const DemoServiceState = require('../models/DemoServiceState')
const { executeRegisteredVerification } = require('../verification/engine')
const { requireAuth, requireChangeOwner, requireRole, httpError } = require('../auth/middleware')

const router = express.Router()
router.use(requireAuth)

const changeTypeValues = [
  'debug_logging',
  'maintenance_mode',
  'feature_flag',
  'server_replicas',
  'other',
]

const createSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(500).optional(),
  changeType: z.enum(changeTypeValues),
  target: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9._-]+$/),
  currentValue: z.string().trim().min(1).max(200),
  previousValue: z.string().trim().min(1).max(200),
  expiresAt: z.iso.datetime({ offset: true }),
  rollbackInstructions: z.string().trim().max(1000).optional(),
  revertCondition: z
    .object({
      field: z.enum(['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount']),
      expectedValue: z.union([z.boolean(), z.number().int().min(0).max(100)]),
      baselineValue: z.union([z.boolean(), z.number().int().min(0).max(100)]).optional(),
    })
    .optional(),
})

const updateSchema = z
  .object({
    title: z.string().trim().min(3).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    rollbackInstructions: z.string().trim().max(1000).optional(),
    status: z.enum(['pending', 'active', 'verified', 'overdue', 'rolled_back', 'closed', 'closed_verified', 'closed_unverified']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

async function addAudit(change, action, actor, details) {
  const entry = {
    action,
    actor: actor._id,
    timestamp: new Date(),
    details,
  }
  change.auditLog.push(entry)
  await Audit.create({ changeId: change._id, ...entry })
  await change.save()
}

function applyOverdue(change) {
  if (
    change.expiresAt < new Date() &&
    !['verified', 'rolled_back', 'closed'].includes(change.status)
  ) {
    change.status = 'overdue'
  }
  return change
}

router.get('/', async (req, res, next) => {
  try {
    const page = Math.min(Math.max(Number(req.query.page) || 1, 1), 10000)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const query = {}
    if (req.user.role !== 'team_lead') query.owner = req.user._id
    if (req.query.status) query.status = req.query.status
    if (req.query.changeType) query.changeType = req.query.changeType
    if (req.query.owner && req.user.role === 'team_lead') {
      if (!mongoose.Types.ObjectId.isValid(req.query.owner)) {
        throw httpError(400, 'VALIDATION_ERROR', 'Invalid owner id')
      }
      query.owner = req.query.owner
    }
    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100)
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { target: { $regex: search, $options: 'i' } },
      ]
    }

    await Change.updateMany(
      {
        expiresAt: { $lt: new Date() },
        status: { $in: ['pending'] },
      },
      { $set: { status: 'overdue' } },
    )

    const allowedSort = new Set([
      'requestedAt',
      'expiresAt',
      'title',
      'status',
      'createdAt',
    ])
    const sortBy = allowedSort.has(req.query.sortBy) ? req.query.sortBy : 'requestedAt'
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1
    const [changes, total] = await Promise.all([
      Change.find(query)
        .populate('owner', 'fullName email role')
        .sort({ [sortBy]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit),
      Change.countDocuments(query),
    ])
    const data = changes.map((change) => {
      const result = change.toObject()
      result.expired = change.expiresAt < new Date() && !['verified', 'rolled_back', 'closed'].includes(change.status)
      return result
    })
    res.json({
      success: true,
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
})

router.post('/', validate(createSchema), async (req, res, next) => {
  try {
    const expiresAt = new Date(req.validatedBody.expiresAt)
    if (expiresAt <= new Date()) {
      throw httpError(400, 'VALIDATION_ERROR', 'expiresAt must be in the future')
    }
    const demoKeys = require('../verification/targets').DEMO_KEYS
    let revertCondition = req.validatedBody.revertCondition
    if (!revertCondition) {
      const fallback = {
        debug_logging: ['debugEnabled', false],
        maintenance_mode: ['maintenanceEnabled', false],
        feature_flag: ['featureFlagEnabled', false],
        server_replicas: ['replicaCount', 3],
      }[req.validatedBody.changeType]
      if (fallback) revertCondition = { field: fallback[0], expectedValue: fallback[1] }
    }
    if (!revertCondition || !demoKeys.includes(req.validatedBody.target)) {
      throw httpError(400, 'VALIDATION_ERROR', 'A valid demo target and revertCondition are required')
    }
    const demoState = await DemoServiceState.findOne({
      owner: req.user._id,
      serviceKey: req.validatedBody.target,
    })
    const baselineValue =
      req.validatedBody.revertCondition?.baselineValue ??
      demoState?.baseline?.[revertCondition.field] ??
      (revertCondition.field === 'replicaCount' ? 3 : false)
    const change = await Change.create({
      ...req.validatedBody,
      expiresAt,
      owner: req.user._id,
      status: 'active',
      revertCondition: {
        field: revertCondition.field,
        expectedValue: revertCondition.expectedValue,
        baselineValue,
      },
      auditLog: [{
        action: 'created',
        actor: req.user._id,
        timestamp: new Date(),
        details: `Change created by ${req.user.fullName}`,
      }],
    })
    await Audit.create({
      changeId: change._id,
      action: 'created',
      actor: req.user._id,
      details: `Change created by ${req.user.fullName}`,
    })
    await change.populate('owner', 'fullName email role')
    res.status(201).json({ success: true, data: change })
  } catch (error) {
    next(error)
  }
})

router.get('/:id', requireChangeOwner, async (req, res) => {
  const change = await req.change.populate('owner', 'fullName email role')
  const result = change.toObject()
  result.expired = change.expiresAt < new Date() && !['verified', 'rolled_back', 'closed'].includes(change.status)
  res.json({ success: true, data: result })
})

router.patch('/:id', requireChangeOwner, validate(updateSchema), async (req, res, next) => {
  try {
    if (req.validatedBody.status && req.user.role !== 'team_lead') {
      throw httpError(403, 'FORBIDDEN', 'Only team leads can change status directly')
    }
    if (
      ['verified', 'closed_verified', 'closed_unverified'].includes(req.validatedBody.status)
    ) {
      throw httpError(403, 'FORBIDDEN', 'Verified and closed statuses require a verification or authorized closure workflow')
    }
    const oldStatus = req.change.status
    Object.assign(req.change, req.validatedBody)
    applyOverdue(req.change)
    await addAudit(
      req.change,
      req.validatedBody.status && req.validatedBody.status !== oldStatus
        ? 'status_changed'
        : 'status_changed',
      req.user,
      `Change updated from ${oldStatus} to ${req.change.status}`,
    )
    await req.change.populate('owner', 'fullName email role')
    res.json({ success: true, data: req.change })
  } catch (error) {
    next(error)
  }
})

router.post('/:id/verify', requireChangeOwner, async (req, res, next) => {
  try {
    const change = req.change
    if (['closed', 'closed_verified', 'closed_unverified'].includes(change.status)) {
      throw httpError(409, 'CONFLICT', 'This change is already closed')
    }
    const lockCutoff = new Date(Date.now() - 30000)
    const lockedChange = await Change.findOneAndUpdate(
      {
        _id: change._id,
        status: { $nin: ['closed', 'closed_verified', 'closed_unverified'] },
        $or: [
          { verificationLockAt: null },
          { verificationLockAt: { $lt: lockCutoff } },
        ],
      },
      { $set: { verificationLockAt: new Date() } },
      { new: true },
    )
    if (!lockedChange) {
      throw httpError(409, 'CONFLICT', 'A conflicting verification or closure is in progress')
    }

    const condition = lockedChange.revertCondition
    if (!condition) {
      await Change.updateOne({ _id: lockedChange._id }, { $set: { verificationLockAt: null } })
      throw httpError(400, 'VALIDATION_ERROR', 'No immutable revert condition is configured')
    }
    const result = await executeRegisteredVerification(
      lockedChange.target,
      lockedChange.owner,
      condition,
    )
    const verification = await Verification.create({
      changeId: lockedChange._id,
      actor: req.user._id,
      timestamp: new Date(),
      expectedValue: condition.expectedValue,
      actualObservedValue: result.actualObservedValue,
      httpStatus: result.httpStatus,
      durationMs: result.durationMs,
      passed: result.passed,
      failureReason: result.failureReason,
    })

    if (result.passed) {
      const closed = await Change.findOneAndUpdate(
        {
          _id: lockedChange._id,
          status: { $nin: ['closed', 'closed_verified', 'closed_unverified'] },
        },
        {
          $set: {
            status: 'closed_verified',
            verificationLockAt: null,
            'verification.attemptedAt': new Date(),
            'verification.verifiedAt': new Date(),
            'verification.verificationMethod': 'http_check',
            'verification.status': 'success',
            'verification.responseCode': result.httpStatus,
          },
        },
        { new: true },
      )
      if (!closed) {
        throw httpError(409, 'CONFLICT', 'This change was closed concurrently')
      }
      closed.auditLog.push({
        action: 'closed_verified',
        actor: req.user._id,
        timestamp: new Date(),
        details: `Verified revert evidence: ${condition.field}=${JSON.stringify(result.actualObservedValue)}`,
      })
      await closed.save()
      await Audit.create({
        changeId: closed._id,
        action: 'closed_verified',
        actor: req.user._id,
        details: `Verified revert evidence: ${condition.field}=${JSON.stringify(result.actualObservedValue)}`,
      })
      await Audit.create({
        changeId: closed._id,
        action: 'verification_succeeded',
        actor: req.user._id,
        details: `Expected ${condition.field}=${JSON.stringify(condition.expectedValue)}; observed ${JSON.stringify(result.actualObservedValue)}`,
      })
    } else {
      lockedChange.status =
        lockedChange.status === 'overdue' ? 'overdue' : 'active'
      lockedChange.verificationLockAt = null
      lockedChange.verification.attemptedAt = new Date()
      lockedChange.verification.status = 'failed'
      lockedChange.verification.responseCode = result.httpStatus
      lockedChange.verification.responseBody = result.failureReason
      lockedChange.auditLog.push({
        action: 'verification_failed',
        actor: req.user._id,
        timestamp: new Date(),
        details: result.failureReason,
      })
      await lockedChange.save()
      await Audit.create({
        changeId: lockedChange._id,
        action: 'verification_failed',
        actor: req.user._id,
        details: result.failureReason,
      })
    }
    const responseChange = await Change.findById(lockedChange._id).populate(
      'owner',
      'fullName email role',
    )
    await responseChange.populate('owner', 'fullName email role')
    res.json({
      success: true,
      data: { change: responseChange, verification },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/:id/verifications', requireChangeOwner, async (req, res, next) => {
  try {
    const page = Math.min(Math.max(Number(req.query.page) || 1, 1), 10000)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const [attempts, total] = await Promise.all([
      Verification.find({ changeId: req.params.id })
        .populate('actor', 'fullName email role')
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Verification.countDocuments({ changeId: req.params.id }),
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

router.post('/:id/extensions', requireChangeOwner, validate(z.object({
  newExpiresAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(10).max(500),
})), async (req, res, next) => {
  try {
    const newExpiresAt = new Date(req.validatedBody.newExpiresAt)
    if (newExpiresAt <= req.change.expiresAt) {
      throw httpError(400, 'VALIDATION_ERROR', 'New expiry must be later than current expiry')
    }
    if (req.change.extensionRequests.some((request) => request.status === 'pending')) {
      throw httpError(409, 'CONFLICT', 'A pending extension request already exists')
    }
    req.change.extensionRequests.push({
      requestedBy: req.user._id,
      requestedAt: new Date(),
      newExpiresAt,
      reason: req.validatedBody.reason,
      status: 'pending',
    })
    await addAudit(req.change, 'extension_requested', req.user, req.validatedBody.reason)
    const extension = req.change.extensionRequests.at(-1)
    res.status(201).json({ success: true, data: { extensionRequest: extension } })
  } catch (error) {
    next(error)
  }
})

router.post('/:id/close', requireChangeOwner, requireRole('team_lead'), validate(z.object({
  reason: z.string().trim().min(3).max(500),
})), async (req, res, next) => {
  try {
    const oldStatus = req.change.status
    req.change.status = 'closed_unverified'
    await addAudit(req.change, 'closed_unverified', req.user, req.validatedBody.reason)
    await req.change.populate('owner', 'fullName email role')
    res.json({ success: true, data: { change: req.change, previousStatus: oldStatus } })
  } catch (error) {
    next(error)
  }
})

router.post(
  '/:id/force-close',
  requireAuth,
  requireRole('team_lead'),
  requireChangeOwner,
  validate(z.object({
    reason: z.string().trim().min(10).max(500),
  })),
  async (req, res, next) => {
    try {
      if (['closed_verified', 'closed_unverified'].includes(req.change.status)) {
        throw httpError(409, 'CONFLICT', 'This change is already closed')
      }
      const closed = await Change.findOneAndUpdate(
        {
          _id: req.change._id,
          status: { $nin: ['closed_verified', 'closed_unverified'] },
        },
        {
          $set: {
            status: 'closed_unverified',
            verificationLockAt: null,
            'verification.verificationMethod': 'manual',
          },
        },
        { new: true },
      )
      if (!closed) throw httpError(409, 'CONFLICT', 'This change was closed concurrently')
      closed.auditLog.push({
        action: 'closed_unverified',
        actor: req.user._id,
        timestamp: new Date(),
        details: req.validatedBody.reason,
      })
      await closed.save()
      await Audit.create({
        changeId: closed._id,
        action: 'closed_unverified',
        actor: req.user._id,
        details: req.validatedBody.reason,
      })
      await closed.populate('owner', 'fullName email role')
      res.json({ success: true, data: { change: closed } })
    } catch (error) {
      next(error)
    }
  },
)

module.exports = router
