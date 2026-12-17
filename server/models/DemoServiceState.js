const mongoose = require('mongoose')

const demoServiceStateSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    serviceKey: {
      type: String,
      required: true,
      enum: [
        'api-gateway',
        'payment-service',
        'notification-service',
        'worker-cluster',
        'analytics-service',
        'authentication-service',
        'reporting-service',
        'cache-service',
      ],
    },
    baseline: {
      debugEnabled: { type: Boolean, default: false },
      maintenanceEnabled: { type: Boolean, default: false },
      featureFlagEnabled: { type: Boolean, default: false },
      replicaCount: { type: Number, default: 3, min: 0, max: 100 },
    },
    debugEnabled: { type: Boolean, default: false },
    maintenanceEnabled: { type: Boolean, default: false },
    featureFlagEnabled: { type: Boolean, default: false },
    replicaCount: { type: Number, default: 3, min: 0, max: 100 },
    synthetic: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
)

demoServiceStateSchema.index({ owner: 1, serviceKey: 1 }, { unique: true })

module.exports =
  mongoose.models.DemoServiceState ||
  mongoose.model('DemoServiceState', demoServiceStateSchema)
