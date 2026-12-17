const { z } = require('zod')

const changeTypeValues = [
  'debug_logging',
  'maintenance_mode',
  'feature_flag',
  'server_replicas',
  'other',
]

const environmentValues = ['production', 'staging', 'development']

const revertConditionSchema = z.object({
  field: z.enum([
    'debugEnabled',
    'maintenanceEnabled',
    'featureFlagEnabled',
    'replicaCount',
  ]),
  expectedValue: z.union([z.boolean(), z.number().int().min(0).max(100)]),
  baselineValue: z
    .union([z.boolean(), z.number().int().min(0).max(100)])
    .optional(),
})

const createChangeSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(500).optional(),
  changeType: z.enum(changeTypeValues),
  target: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9._-]+$/),
  environment: z.enum(environmentValues).default('production'),
  currentValue: z.string().trim().min(1).max(200),
  previousValue: z.string().trim().min(1).max(200),
  expiresAt: z.iso.datetime({ offset: true }),
  rollbackInstructions: z.string().trim().max(1000).optional(),
  revertCondition: revertConditionSchema.optional(),
  tags: z.array(z.string().trim().max(50)).max(10).default([]),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  reason: z.string().trim().max(500).optional(),
})

const updateChangeSchema = z.object({
  title: z.string().trim().min(3).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  rollbackInstructions: z.string().trim().max(1000).optional(),
  status: z.enum([
    'pending',
    'active',
    'verified',
    'overdue',
    'rolled_back',
    'closed',
    'closed_verified',
    'closed_unverified',
  ]).optional(),
  tags: z.array(z.string().trim().max(50)).max(10).optional(),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  reason: z.string().trim().min(1).max(500).optional(),
})

const extendChangeSchema = z.object({
  newExpiresAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(10).max(500),
})

const closeChangeSchema = z.object({
  reason: z.string().trim().min(3).max(500),
})

const paramIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId format')

module.exports = {
  createChangeSchema,
  updateChangeSchema,
  extendChangeSchema,
  closeChangeSchema,
  paramIdSchema,
  revertConditionSchema,
  changeTypeValues,
  environmentValues,
}