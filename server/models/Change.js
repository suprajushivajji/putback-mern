const mongoose = require('mongoose')

const auditSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'status_changed',
        'change_updated',
        'verified',
        'rolled_back',
        'closed',
        'closed_verified',
        'closed_unverified',
        'verification_failed',
        'verification_succeeded',
        'extension_requested',
        'extension_approved',
        'extension_rejected',
      ],
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    timestamp: { type: Date, default: Date.now },
    details: { type: String, maxlength: 1000 },
    synthetic: { type: Boolean, default: false },
    syntheticSeedId: { type: String, trim: true },
  },
  { _id: true },
)

const extensionSchema = new mongoose.Schema(
  {
    syntheticSeedId: { type: String, trim: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedAt: { type: Date, default: Date.now },
    newExpiresAt: { type: Date, required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: false },
)

const changeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    reason: { type: String, trim: true, maxlength: 500 },
    synthetic: { type: Boolean, default: false, index: true },
    syntheticSeedId: { type: String, trim: true, index: true },
    riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    closureReason: { type: String, trim: true, maxlength: 500 },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    tags: [{ type: String, trim: true, maxlength: 50 }],
    changeType: {
      type: String,
      enum: ['debug_logging', 'maintenance_mode', 'feature_flag', 'server_replicas', 'other'],
      required: true,
    },
    target: { type: String, required: true, trim: true, maxlength: 100 },
    currentValue: { type: String, required: true, trim: true, maxlength: 200 },
    previousValue: { type: String, required: true, trim: true, maxlength: 200 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    closedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'active', 'verified', 'overdue', 'rolled_back', 'closed', 'closed_verified', 'closed_unverified'],
      default: 'pending',
    },
    revertCondition: {
      field: {
        type: String,
        enum: ['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount'],
        required: true,
      },
      expectedValue: { type: mongoose.Schema.Types.Mixed, required: true },
      baselineValue: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    verificationLockAt: { type: Date, default: null },
    rollbackInstructions: { type: String, trim: true, maxlength: 1000 },
    verification: {
      attemptedAt: Date,
      verifiedAt: Date,
      verificationMethod: { type: String, enum: ['http_check', 'manual'], default: 'http_check' },
      status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
      responseCode: Number,
      responseBody: { type: String, maxlength: 1000 },
    },
    extensionRequests: [extensionSchema],
    auditLog: [auditSchema],
  },
  { timestamps: true },
)

changeSchema.index({ owner: 1, status: 1 })
changeSchema.index({ expiresAt: 1 })
changeSchema.index({ status: 1, expiresAt: 1 })
changeSchema.index({ title: 'text', description: 'text', target: 'text' })

changeSchema.methods.applyOverdue = function applyOverdue() {
  if (
    this.expiresAt &&
    this.expiresAt < new Date() &&
    !['verified', 'rolled_back', 'closed'].includes(this.status)
  ) {
    this.status = 'overdue'
  }
  return this
}

module.exports = mongoose.models.Change || mongoose.model('Change', changeSchema)
