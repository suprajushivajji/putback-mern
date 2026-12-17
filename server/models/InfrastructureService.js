const mongoose = require('mongoose')

const infrastructureServiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    key: { type: String, required: true, trim: true, lowercase: true, unique: true },
    target: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    healthUrl: { type: String, required: true, trim: true },
    state: { type: mongoose.Schema.Types.Mixed, default: {} },
    environment: { type: String, enum: ['production', 'staging', 'development'], default: 'production' },
    criticality: { type: String, enum: ['critical', 'high', 'medium', 'low'], default: 'high' },
    supportedVerificationTypes: [{
      type: String,
      enum: ['debugEnabled', 'maintenanceEnabled', 'featureFlagEnabled', 'replicaCount'],
    }],
    active: { type: Boolean, default: true },
    synthetic: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
)

module.exports =
  mongoose.models.InfrastructureService ||
  mongoose.model('InfrastructureService', infrastructureServiceSchema)
