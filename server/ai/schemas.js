const { z } = require('zod')

const text = (max = 900) => z.string().trim().min(1).max(max)
const textList = (maxItems = 6) => z.array(text(250)).min(1).max(maxItems)
const verificationType = z.enum([
  'debugEnabled',
  'maintenanceEnabled',
  'featureFlagEnabled',
  'replicaCount',
])

const resultSchemas = {
  risk_analysis: z.object({
    riskLevel: z.enum(['low', 'medium', 'high', 'critical']),
    explanation: text(),
    precautions: textList(),
    remediationActions: textList(),
  }).strict(),
  rollback_plan: z.object({
    summary: text(),
    rollbackInstructions: textList(8),
    precautions: textList(),
  }).strict(),
  verification_recommendation: z.object({
    suggestedVerificationType: verificationType,
    rationale: text(),
    verificationSteps: textList(),
  }).strict(),
  overdue_analysis: z.object({
    impactLevel: z.enum(['low', 'medium', 'high', 'critical']),
    summary: text(),
    impactAssessment: text(),
    precautions: textList(),
    remediationActions: textList(),
  }).strict(),
  change_summary: z.object({
    summary: text(),
    keyEvents: textList(8),
    outstandingRisks: z.array(text(250)).max(6),
  }).strict(),
}

module.exports = { resultSchemas, verificationType }
