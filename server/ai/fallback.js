const TYPE_LABELS = {
  debugEnabled: 'debug logging',
  maintenanceEnabled: 'maintenance mode',
  featureFlagEnabled: 'feature flag',
  replicaCount: 'replica count',
}

function listRollbackSteps(change) {
  const savedSteps = change.rollbackInstructions
    ?.split(/\r?\n/)
    .map((step) => step.trim())
    .filter(Boolean)

  if (savedSteps?.length) return savedSteps.slice(0, 8)

  const condition = change.revertCondition || {}
  const label = TYPE_LABELS[condition.field] || 'the changed configuration'
  return [
    `Restore ${label} for ${change.target} to its recorded baseline.`,
    'Confirm the service is healthy using the registered verification check.',
  ]
}

function buildFallback(type, change, auditEvents = []) {
  const fieldLabel = TYPE_LABELS[change?.revertCondition?.field] || 'configuration'
  const riskLevel = ['low', 'medium', 'high', 'critical'].includes(change?.riskLevel)
    ? change.riskLevel
    : 'medium'

  switch (type) {
    case 'risk_analysis':
      return {
        riskLevel,
        explanation: `${riskLevel[0].toUpperCase()}${riskLevel.slice(1)} risk is recorded for this ${change.changeType.replaceAll('_', ' ')} change on ${change.target}. This is a deterministic assessment based on the saved change metadata, not an infrastructure inspection.`,
        precautions: [
          'Keep the change within its recorded expiry and assigned owner.',
          'Use the saved rollback instructions and verify the immutable baseline.',
        ],
        remediationActions: [
          'Review the change scope and operational impact with the service owner.',
          'Restore the recorded baseline and run the server-side verification endpoint.',
        ],
      }
    case 'rollback_plan':
      return {
        summary: `Restore ${fieldLabel} on ${change.target} to the saved baseline value ${JSON.stringify(change.revertCondition.expectedValue)}.`,
        rollbackInstructions: listRollbackSteps(change),
        precautions: [
          'Do not change the immutable verification condition.',
          'Use the registered service workflow; this recommendation does not modify infrastructure.',
        ],
      }
    case 'verification_recommendation':
      return {
        suggestedVerificationType: change.revertCondition.field,
        rationale: `The saved revert condition checks ${fieldLabel} against its recorded baseline. The recommendation does not decide whether verification passes.`,
        verificationSteps: [
          'Restore the service configuration using the recorded rollback steps.',
          'Request verification through PutBack so the server reads the registered target.',
          'Treat only the verification engine result as evidence of success.',
        ],
      }
    case 'overdue_analysis': {
      const overdueHours = Math.max(0, Math.floor((Date.now() - new Date(change.expiresAt).getTime()) / 3_600_000))
      const impactLevel = riskLevel === 'critical' || overdueHours >= 72
        ? 'critical'
        : riskLevel === 'high' || overdueHours >= 24
          ? 'high'
          : riskLevel
      return {
        impactLevel,
        summary: `This ${change.changeType.replaceAll('_', ' ')} change is overdue by approximately ${overdueHours} hour(s).`,
        impactAssessment: `The recorded ${riskLevel} risk and overdue duration require owner review. PutBack has not inspected external infrastructure.`,
        precautions: [
          'Confirm the service owner and current operational impact before acting.',
          'Do not infer that the change has been reverted from its expiry alone.',
        ],
        remediationActions: [
          'Review the saved rollback procedure with the responsible engineer.',
          'Restore the baseline, then run server-side verification; otherwise request a lead review.',
        ],
      }
    }
    case 'change_summary':
      return {
        summary: `${change.title}: ${change.status} ${change.changeType.replaceAll('_', ' ')} on ${change.target}; expires ${new Date(change.expiresAt).toISOString()}.`,
        keyEvents: auditEvents.slice(0, 8).map((event) => (
          `${new Date(event.timestamp).toISOString()} — ${event.synthetic ? '[synthetic] ' : ''}${event.action}`
        )),
        outstandingRisks: [
          ...(change.status === 'closed_unverified' ? ['This change was manually closed without verification evidence.'] : []),
          ...(change.status === 'overdue' ? ['The recorded expiry has passed; verify current service state.'] : []),
          ...(change.status === 'active' ? ['The change remains active until it is safely reverted and verified.'] : []),
        ],
      }
    default:
      throw new Error(`Unsupported analysis type: ${type}`)
  }
}

module.exports = { buildFallback }
