const mongoose = require('mongoose')

const auditSchema = new mongoose.Schema(
  {
    changeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Change', required: true },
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
    synthetic: { type: Boolean, default: false, index: true },
    syntheticSeedId: { type: String, trim: true, index: true },
  },
  { timestamps: false },
)

auditSchema.index({ changeId: 1, timestamp: -1 })
auditSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 })

module.exports = mongoose.models.Audit || mongoose.model('Audit', auditSchema)
