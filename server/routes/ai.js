const express = require('express')
const { rateLimit } = require('express-rate-limit')
const Audit = require('../models/Audit')
const Change = require('../models/Change')
const { requireAuth, httpError } = require('../auth/middleware')
const { validate, z } = require('../lib/validation')
const { analyze, getAIStatus } = require('../ai/service')
const { DEMO_KEYS } = require('../verification/targets')

const router = express.Router()
router.use(requireAuth)
router.use(rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    success: false,
    error: { code: 'AI_RATE_LIMITED', message: 'Too many AI requests. Please wait before trying again.' },
  }),
}))

const revertConditionSchema = z.object({
  field: z.enum(['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount']),
  expectedValue: z.union([z.boolean(), z.number().int().min(0).max(100)]),
})

const draftSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(500).optional().default(''),
  reason: z.string().trim().max(500).optional().default(''),
  changeType: z.enum(['debug_logging', 'maintenance_mode', 'feature_flag', 'server_replicas', 'other']),
  target: z.enum(DEMO_KEYS),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  status: z.literal('draft').default('draft'),
  expiresAt: z.iso.datetime({ offset: true }),
  rollbackInstructions: z.string().trim().max(1000).optional().default(''),
  currentValue: z.string().trim().max(200).optional().default(''),
  previousValue: z.string().trim().max(200).optional().default(''),
  revertCondition: revertConditionSchema,
}).strict()

const changeRequestSchema = z.object({
  changeId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid change ID'),
}).strict()

const changeOrDraftSchema = z.object({
  changeId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid change ID').optional(),
  draft: draftSchema.optional(),
}).strict().refine((value) => Boolean(value.changeId) !== Boolean(value.draft), {
  message: 'Provide either changeId or draft',
})

async function loadChange(req, changeId) {
  const change = await Change.findById(changeId)
  if (!change) throw httpError(404, 'NOT_FOUND', 'Change not found')
  if (req.user.role !== 'team_lead' && String(change.owner) !== String(req.user._id)) {
    throw httpError(403, 'FORBIDDEN', 'You can only request analysis for changes you own')
  }
  return change
}

async function loadAuditEvents(changeId) {
  return Audit.find({ changeId })
    .select('action timestamp synthetic')
    .sort({ timestamp: -1 })
    .limit(30)
    .lean()
}

function sendAnalysis(res, result) {
  res.json({ success: true, data: result })
}

router.get('/status', async (req, res, next) => {
  try {
    res.json({ success: true, data: await getAIStatus(req.user._id) })
  } catch (error) {
    next(error)
  }
})

router.post('/risk-analysis', validate(changeOrDraftSchema), async (req, res, next) => {
  try {
    const change = req.validatedBody.changeId
      ? await loadChange(req, req.validatedBody.changeId)
      : req.validatedBody.draft
    const result = await analyze({
      type: 'risk_analysis',
      change,
      userId: req.user._id,
      associateChange: Boolean(req.validatedBody.changeId),
    })
    sendAnalysis(res, result)
  } catch (error) {
    next(error)
  }
})

router.post('/rollback-plan', validate(changeOrDraftSchema), async (req, res, next) => {
  try {
    const change = req.validatedBody.changeId
      ? await loadChange(req, req.validatedBody.changeId)
      : req.validatedBody.draft
    const result = await analyze({
      type: 'rollback_plan',
      change,
      userId: req.user._id,
      associateChange: Boolean(req.validatedBody.changeId),
    })
    sendAnalysis(res, result)
  } catch (error) {
    next(error)
  }
})

router.post('/verification-recommendation', validate(changeRequestSchema), async (req, res, next) => {
  try {
    const change = await loadChange(req, req.validatedBody.changeId)
    sendAnalysis(res, await analyze({
      type: 'verification_recommendation',
      change,
      userId: req.user._id,
    }))
  } catch (error) {
    next(error)
  }
})

router.post('/overdue-analysis', validate(changeRequestSchema), async (req, res, next) => {
  try {
    const change = await loadChange(req, req.validatedBody.changeId)
    if (
      new Date(change.expiresAt) >= new Date() ||
      ['closed_verified', 'closed_unverified', 'verified', 'rolled_back', 'closed'].includes(change.status)
    ) {
      throw httpError(400, 'VALIDATION_ERROR', 'Only an expired, unclosed change can be analyzed as overdue')
    }
    const auditEvents = await loadAuditEvents(change._id)
    sendAnalysis(res, await analyze({
      type: 'overdue_analysis',
      change,
      auditEvents,
      userId: req.user._id,
    }))
  } catch (error) {
    next(error)
  }
})

router.post('/change-summary', validate(changeRequestSchema), async (req, res, next) => {
  try {
    const change = await loadChange(req, req.validatedBody.changeId)
    const auditEvents = await loadAuditEvents(change._id)
    sendAnalysis(res, await analyze({
      type: 'change_summary',
      change,
      auditEvents,
      userId: req.user._id,
    }))
  } catch (error) {
    next(error)
  }
})

module.exports = router
