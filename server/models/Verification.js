const mongoose = require('mongoose')

const verificationSchema = new mongoose.Schema(
  {
    changeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Change', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    expectedValue: { type: mongoose.Schema.Types.Mixed, required: true },
    actualObservedValue: { type: mongoose.Schema.Types.Mixed },
    httpStatus: { type: Number },
    durationMs: { type: Number, required: true, min: 0 },
    passed: { type: Boolean, required: true, index: true },
    failureReason: { type: String, maxlength: 1000 },
    synthetic: { type: Boolean, default: false, index: true },
    syntheticSeedId: { type: String, trim: true, index: true },
    executionMode: { type: String, enum: ['live_http', 'synthetic'], default: 'live_http' },
  },
  { timestamps: false },
)

verificationSchema.index({ changeId: 1, timestamp: -1 })

module.exports =
  mongoose.models.Verification || mongoose.model('Verification', verificationSchema)
