const express = require('express')
const Change = require('../models/Change')
const Audit = require('../models/Audit')
const { requireAuth, requireRole, httpError } = require('../auth/middleware')
const { z, validate } = require('../lib/validation')

const router = express.Router()
router.use(requireAuth, requireRole('team_lead'))

router.get('/', async (req, res, next) => {
  try {
    const page = Math.min(Math.max(Number(req.query.page) || 1, 1), 10000)
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
    const status = req.query.status || 'pending'
    const [changes, total] = await Promise.all([
      Change.find({ 'extensionRequests.status': status })
        .populate('owner', 'fullName email role')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Change.countDocuments({ 'extensionRequests.status': status }),
    ])
    const requests = changes.flatMap((change) =>
      change.extensionRequests
        .filter((request) => request.status === status)
        .map((request) => ({ ...request.toObject(), changeId: change._id, changeTitle: change.title })),
    )
    res.json({
      success: true,
      data: requests,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id/review', validate(z.object({
  action: z.enum(['approve', 'reject']),
  notes: z.string().trim().max(500).optional(),
})), async (req, res, next) => {
  try {
    const change = await Change.findOne({ 'extensionRequests._id': req.params.id })
    if (!change) throw httpError(404, 'NOT_FOUND', 'Extension request not found')
    const request = change.extensionRequests.id(req.params.id)
    if (!request) throw httpError(404, 'NOT_FOUND', 'Extension request not found')
    if (request.status !== 'pending') {
      throw httpError(409, 'CONFLICT', 'Extension request has already been decided')
    }
    request.status = req.validatedBody.action === 'approve' ? 'approved' : 'rejected'
    request.approvedBy = req.user._id
    request.approvedAt = new Date()
    request.notes = req.validatedBody.notes
    if (request.status === 'approved') change.expiresAt = request.newExpiresAt
    const action = request.status === 'approved' ? 'extension_approved' : 'extension_rejected'
    change.auditLog.push({
      action,
      actor: req.user._id,
      timestamp: new Date(),
      details: req.validatedBody.notes || `Extension ${request.status}`,
    })
    await change.save()
    await Audit.create({
      changeId: change._id,
      action,
      actor: req.user._id,
      details: req.validatedBody.notes || `Extension ${request.status}`,
    })
    res.json({ success: true, data: { extensionRequest: request, change } })
  } catch (error) {
    next(error)
  }
})

module.exports = router
