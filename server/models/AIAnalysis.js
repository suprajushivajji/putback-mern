const mongoose = require('mongoose')

const aiAnalysisSchema = new mongoose.Schema(
  {
    changeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Change', default: null, index: true },
    requestingUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    analysisType: {
      type: String,
      enum: [
        'risk_analysis',
        'rollback_plan',
        'verification_recommendation',
        'overdue_analysis',
        'change_summary',
      ],
      required: true,
    },
    result: { type: mongoose.Schema.Types.Mixed, required: true },
    source: { type: String, enum: ['openrouter_ai', 'rule_based'], required: true },
    modelUsed: { type: String, default: null },
    cacheKey: { type: String, required: true },
  },
  { timestamps: true },
)

aiAnalysisSchema.index(
  { requestingUser: 1, analysisType: 1, cacheKey: 1, source: 1 },
  { unique: true },
)
aiAnalysisSchema.index({ changeId: 1, createdAt: -1 })

module.exports = mongoose.models.AIAnalysis || mongoose.model('AIAnalysis', aiAnalysisSchema)
