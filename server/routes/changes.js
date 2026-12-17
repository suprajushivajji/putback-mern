const express = require('express')
const mongoose = require('mongoose')
const { z, validate } = require('../lib/validation')
const Change = require('../models/Change')
const Audit = require('../models/Audit')
const Verification = require('../models/Verification')
const InfrastructureService = require('../models/InfrastructureService')
const DemoServiceState = require('../models/DemoServiceState')
const { executeRegisteredVerification } = require('../verification/engine')
const { requireAuth, requireChangeOwner, requireRole, httpError } = require('../auth/middleware')

const router = express.Router()
router.use(requireAuth)

const createSchema = z
  .object({
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().max(500).optional(),
    changeType: z.enum([
      'debug_logging',
      'maintenance_mode',
      'feature_flag',
      'server_replicas',
      'other',
    ]),
    target: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9._-]+$/),
    environment: z.enum(['production', 'staging', 'development']).default('production'),
    currentValue: z.string().trim().min(1).max(200),
    previousValue: z.string().trim().min(1).max(200),
    expiresAt: z.iso.datetime({ offset: true }),
    rollbackInstructions: z.string().trim().max(1000).optional(),
    revertCondition: z
      .object({
        field: z.enum(['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount']),
        expectedValue: z.union([z.boolean(), z.number().int().min(0).max(100)]),
        baselineValue: z
          .union([z.boolean(), z.number().int().min(0).max(100)])
          .optional(),
      })
      .optional(),
    tags: z.array(z.string().trim().max(50)).max(10).default([]),
    riskLevel: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
    reason: z.string().trim().min(1).max(500),
  })
  .refine((value) => new Date(value.expiresAt) > new Date(), {
    message: 'expiresAt must be in the future',
  })

const updateSchema = z
  .object({
    title: z.string().trim().min(3).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    reason: z.string().trim().min(1).max(500).optional(),
    riskLevel: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    rollbackInstructions: z.string().trim().max(1000).optional(),
    status: z.enum(['pending', 'active', 'verified', 'overdue', 'rolled_back', 'closed', 'closed_verified', 'closed_unverified']).optional(),
    revertCondition: z.object({
      field: z.enum(['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount']),
      expectedValue: z.union([z.boolean(), z.number().int().min(0).max(100)]),
      baselineValue: z.union([z.boolean(), z.number().int().min(0).max(100)]).optional(),
    }).optional(),
    verification: z.unknown().optional(),
    owner: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    requestedAt: z.iso.datetime({ offset: true }).optional(),
    expiresAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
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
    change.expiresAt &&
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

    // Status filtering
    if (req.query.status) {
      if (!['active', 'pending', 'overdue', 'closed', 'closed_verified', 'closed_unverified'].includes(req.query.status)) {
        throw httpError(400, 'VALIDATION_ERROR', 'Invalid status filter')
      }
      if (req.query.status !== 'overdue') query.status = req.query.status
      else {
        // overdue is dynamic: query active changes that have expired
        query.status = { $in: ['active', 'pending', 'overdue'] }
        query.expiresAt = { $lt: new Date() }
      }
    }

    // Risk level filtering
    if (req.query.riskLevel) {
      if (!['low', 'medium', 'high', 'critical'].includes(req.query.riskLevel)) {
        throw httpError(400, 'VALIDATION_ERROR', 'Invalid riskLevel filter')
      }
      query.riskLevel = req.query.riskLevel
    }

    // Service filtering (target)
    const serviceKey = req.query.service || req.query.target
    if (serviceKey) {
      const service = await InfrastructureService.findOne({ key: serviceKey })
      if (!service) throw httpError(404, 'NOT_FOUND', 'Service not found')
      query.target = service.key
    }

    // Owner filtering
    if (req.query.owner && req.user.role === 'team_lead') {
      if (!mongoose.Types.ObjectId.isValid(req.query.owner)) {
        throw httpError(400, 'VALIDATION_ERROR', 'Invalid owner id')
      }
      query.owner = req.query.owner
    }

    // Environment filtering
    if (req.query.environment) {
      if (!['production', 'staging', 'development'].includes(req.query.environment)) {
        throw httpError(400, 'VALIDATION_ERROR', 'Invalid environment filter')
      }
      query.environment = req.query.environment
    }

    // Tag filtering
    if (req.query.tags) {
      const tags = req.query.tags.split(',').filter(Boolean)
      if (tags.length) query.tags = { $in: tags }
    }

    // Search (text search)
    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100)
      if (search) {
        query.$or = [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { target: { $regex: search, $options: 'i' } },
          { reason: { $regex: search, $options: 'i' } },
          { rollbackInstructions: { $regex: search, $options: 'i' } },
        ]
      }
    }

    // Sort
    const allowedSort = new Set(['requestedAt', 'expiresAt', 'title', 'status', 'createdAt', 'riskLevel'])
    const sortBy = allowedSort.has(req.query.sortBy) ? req.query.sortBy : 'requestedAt'
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1

    // Apply dynamic overdue: update status for expired active changes
    await Change.updateMany(
      {
        expiresAt: { $lt: new Date() },
        status: { $in: ['active', 'pending'] },
      },
      { $set: { status: 'overdue' } },
    )

    const [changes, total] = await Promise.all([
      Change.find(query)
        .populate('owner', 'fullName email role')
        .sort({ [sortBy]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit),
      Change.countDocuments(query),
    ])

    // Compute dueSoon for active changes with expiresAt within 24 hours
    const now = new Date()
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const data = changes.map((change) => {
      const result = change.toObject()
      result.expired = result.expiresAt < now && !['verified', 'rolled_back', 'closed'].includes(result.status)
      result.dueSoon = result.status === 'active' && result.expiresAt >= now && result.expiresAt <= in24Hours
      return result
    })

    // Also mark expired for display
    res.json({
      success: true,
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
})

router.post('/', requireAuth, validate(createSchema), async (req, res, next) => {
  try {
    if (req.user.role !== 'team_lead') {
      // Engineers can create changes with themselves as owner
      // but must not be able to set owner to someone else
      if (req.body.owner) {
        throw httpError(403, 'FORBIDDEN', 'Only team leads can set owner explicitly')
      }
    }
    const expiresAt = new Date(req.validatedBody.expiresAt)
    if (expiresAt <= new Date()) {
      throw httpError(400, 'VALIDATION_ERROR', 'expiresAt must be in the future')
    }
    const demoKeys = require('../verification/targets').DEMO_KEYS
    if (!demoKeys.includes(req.validatedBody.target)) {
      throw httpError(400, 'VALIDATION_ERROR', 'A valid demo target is required')
    }
    const demoState = await DemoServiceState.findOne({
      owner: req.user._id,
      serviceKey: req.validatedBody.target,
    })
    const revertCondition = req.validatedBody.revertCondition ||
      ({
        debug_logging: { field: 'debugEnabled', expectedValue: false },
        maintenance_mode: { field: 'maintenanceEnabled', expectedValue: false },
        feature_flag: { field: 'featureFlagEnabled', expectedValue: false },
        server_replicas: { field: 'replicaCount', expectedValue: 3 },
      })[req.validatedBody.changeType]

    const change = await Change.create({
      ...req.validatedBody,
      expiresAt,
      owner: req.user._id,
      environment: req.validatedBody.environment,
      tags: req.validatedBody.tags,
      status: 'active',
      revertCondition,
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

router.get('/:id', requireChangeOwner, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw httpError(400, 'VALIDATION_ERROR', 'Invalid change id')
    }
    const change = await req.change.populate('owner', 'fullName email role')
    const result = change.toObject()
    const now = new Date()
    result.expired = result.expiresAt < now && !['verified', 'rolled_back', 'closed'].includes(result.status)
    result.dueSoon = result.status === 'active' && result.expiresAt >= now && result.expiresAt <= new Date(now.getTime() + 24 * 60 * 60 * 1000)
    res.json({ success: true, data: result })
  } catch (error) {
    next(error)
  }
})

router.post('/:id/verify', requireChangeOwner, async (req, res, next) => {
  let session
  let lockAt
  try {
    lockAt = new Date()
    const lockedChange = await Change.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['pending', 'active', 'overdue'] },
        verificationLockAt: null,
      },
      { $set: { verificationLockAt: lockAt } },
      { returnDocument: 'after' },
    )
    if (!lockedChange) {
      throw httpError(409, 'CONFLICT', 'Change is already closed or being verified')
    }

    const evidence = await executeRegisteredVerification(
      lockedChange.target,
      lockedChange.owner,
      lockedChange.revertCondition,
    )
    const timestamp = new Date()
    const action = evidence.passed ? 'verification_succeeded' : 'verification_failed'
    const auditEntry = {
      action,
      actor: req.user._id,
      timestamp,
      details: evidence.passed
        ? 'Server-side revert verification succeeded.'
        : evidence.failureReason || 'Server-side revert verification failed.',
    }
    session = await mongoose.startSession()
    let responseData
    await session.withTransaction(async () => {
      const change = await Change.findOneAndUpdate(
        {
          _id: lockedChange._id,
          status: { $in: ['pending', 'active', 'overdue'] },
          verificationLockAt: lockAt,
        },
        {
          $set: {
            status: evidence.passed ? 'closed_verified' : 'active',
            closedAt: evidence.passed ? timestamp : null,
            verificationLockAt: null,
            verification: {
              attemptedAt: timestamp,
              verifiedAt: evidence.passed ? timestamp : null,
              verificationMethod: 'http_check',
              status: evidence.passed ? 'success' : 'failed',
              responseCode: evidence.httpStatus,
            },
          },
          $push: { auditLog: auditEntry },
        },
        { returnDocument: 'after', session, runValidators: true },
      )
      if (!change) {
        throw httpError(409, 'CONFLICT', 'Change state changed during verification')
      }

      const [verification] = await Verification.create([{
        changeId: change._id,
        actor: req.user._id,
        timestamp,
        expectedValue: evidence.expectedValue,
        actualObservedValue: evidence.actualObservedValue,
        httpStatus: evidence.httpStatus,
        durationMs: evidence.durationMs,
        passed: evidence.passed,
        failureReason: evidence.failureReason || undefined,
        executionMode: 'live_http',
      }], { session })
      await Audit.create([{ changeId: change._id, ...auditEntry }], { session })
      responseData = { change, verification }
    })
    await responseData.change.populate('owner', 'fullName email role')
    res.json({ success: true, data: responseData })
  } catch (error) {
    next(error)
  } finally {
    if (lockAt) {
      await Change.updateOne(
        { _id: req.params.id, verificationLockAt: lockAt },
        { $set: { verificationLockAt: null } },
      ).catch(next)
    }
    if (session) await session.endSession()
  }
})

router.get('/:id/verifications', requireChangeOwner, async (req, res, next) => {
  try {
    const verifications = await Verification.find({ changeId: req.change._id })
      .populate('actor', 'fullName email role')
      .sort({ timestamp: -1 })
    res.json({ success: true, data: verifications })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id', requireChangeOwner, validate(updateSchema), async (req, res, next) => {
  try {
    // Prevent modification of protected fields
    const protectedFields = ['status', 'revertCondition', 'verification', 'owner', 'requestedAt', 'expiresAt']
    for (const field of protectedFields) {
      if (req.validatedBody[field] !== undefined) {
        throw httpError(403, 'FORBIDDEN', `Field "${field}" is protected and cannot be modified`)
      }
    }
    Object.assign(req.change, req.validatedBody)
    applyOverdue(req.change)
    await addAudit(
      req.change,
      'change_updated',
      req.user,
      'Permitted change details were updated.',
    )
    await req.change.populate('owner', 'fullName email role')
    res.json({ success: true, data: req.change })
  } catch (error) {
    next(error)
  }
})

// GET /api/changes/:id/audit
router.get('/:id/audit', requireChangeOwner, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw httpError(400, 'VALIDATION_ERROR', 'Invalid change id')
    }
    const audit = await Audit.find({ changeId: req.params.id })
      .populate('actor', 'fullName email role')
      .sort({ timestamp: -1 })
    res.json({ success: true, data: audit })
  } catch (error) {
    next(error)
  }
})

// POST /api/changes/:id/extend
router.post(['/:id/extend', '/:id/extensions'], requireChangeOwner, validate(
  z.object({
    newExpiresAt: z.iso.datetime({ offset: true }),
    reason: z.string().trim().min(10).max(500),
  }),
), async (req, res, next) => {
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

// POST /api/changes/:id/close
router.post(['/:id/close', '/:id/force-close'], requireChangeOwner, requireRole('team_lead'), validate(
  z.object({
    reason: z.string().trim().min(3).max(500),
  }),
), async (req, res, next) => {
  try {
    if (['closed_verified', 'closed_unverified'].includes(req.change.status)) {
      throw httpError(409, 'CONFLICT', 'This change is already closed')
    }
    const oldStatus = req.change.status
    req.change.status = 'closed_unverified'
    await addAudit(req.change, 'closed_unverified', req.user, req.validatedBody.reason)
    await req.change.populate('owner', 'fullName email role')
    res.json({ success: true, data: { change: req.change, previousStatus: oldStatus } })
  } catch (error) {
    next(error)
  }
})

module.exports = router
