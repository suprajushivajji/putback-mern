const express = require('express')
const mongoose = require('mongoose')
const DemoServiceState = require('../models/DemoServiceState')
const { requireAuth, httpError } = require('../auth/middleware')
const { z, validate } = require('../lib/validation')
const { DEMO_KEYS } = require('../verification/targets')

const router = express.Router()

const patchSchema = z
  .object({
    debugEnabled: z.boolean().optional(),
    maintenanceEnabled: z.boolean().optional(),
    featureFlagEnabled: z.boolean().optional(),
    replicaCount: z.number().int().min(0).max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

async function ensureUserStates(ownerId) {
  const existing = await DemoServiceState.find({ owner: ownerId })
  const existingKeys = new Set(existing.map((state) => state.serviceKey))
  const missing = DEMO_KEYS.filter((key) => !existingKeys.has(key))
  if (missing.length) {
    await DemoServiceState.insertMany(
      missing.map((serviceKey) => ({
        owner: ownerId,
        serviceKey,
        baseline: {
          debugEnabled: false,
          maintenanceEnabled: false,
          featureFlagEnabled: false,
          replicaCount: serviceKey === 'worker-cluster' ? 4 : 3,
        },
        debugEnabled: false,
        maintenanceEnabled: false,
        featureFlagEnabled: false,
        replicaCount: serviceKey === 'worker-cluster' ? 4 : 3,
      })),
      { ordered: false },
    )
  }
  return DemoServiceState.find({ owner: ownerId }).sort({ serviceKey: 1 })
}

router.get('/services', requireAuth, async (req, res, next) => {
  try {
    const states = await ensureUserStates(req.user._id)
    res.json({ success: true, data: states })
  } catch (error) {
    next(error)
  }
})

router.patch('/services/:serviceKey', requireAuth, validate(patchSchema), async (req, res, next) => {
  try {
    if (!DEMO_KEYS.includes(req.params.serviceKey)) {
      throw httpError(404, 'NOT_FOUND', 'Demo service not found')
    }
    await ensureUserStates(req.user._id)
    const state = await DemoServiceState.findOneAndUpdate(
      { owner: req.user._id, serviceKey: req.params.serviceKey },
      { $set: req.validatedBody },
      { returnDocument: 'after', runValidators: true },
    )
    res.json({ success: true, data: state })
  } catch (error) {
    next(error)
  }
})

router.get('/internal/services/:serviceKey/snapshot', async (req, res, next) => {
  try {
    if (!process.env.INTERNAL_DEMO_SECRET) {
      throw httpError(503, 'INTERNAL_ERROR', 'Internal demo secret is not configured')
    }
    const secret = req.get('x-putback-internal-secret')
    const ownerId = req.get('x-putback-owner-id')
    if (secret !== process.env.INTERNAL_DEMO_SECRET) {
      throw httpError(401, 'UNAUTHORIZED', 'Invalid internal demo credentials')
    }
    if (!ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
      throw httpError(401, 'UNAUTHORIZED', 'Invalid internal owner')
    }
    if (!DEMO_KEYS.includes(req.params.serviceKey)) {
      throw httpError(404, 'NOT_FOUND', 'Demo service not found')
    }
    await ensureUserStates(ownerId)
    const state = await DemoServiceState.findOne({
      owner: ownerId,
      serviceKey: req.params.serviceKey,
    })
    res.json({
      success: true,
      data: {
        serviceKey: state.serviceKey,
        debugEnabled: state.debugEnabled,
        maintenanceEnabled: state.maintenanceEnabled,
        featureFlagEnabled: state.featureFlagEnabled,
        replicaCount: state.replicaCount,
      },
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
