const statusLabels = {
  pending: 'Pending',
  active: 'Active',
  overdue: 'Overdue',
  verified: 'Verified',
  closed_verified: 'Closed · verified',
  closed_unverified: 'Closed · unverified',
  rejected: 'Rejected',
  approved: 'Approved',
  failed: 'Failed',
  success: 'Passed',
}

export function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-${String(status || 'pending').replaceAll('_', '-')}`}>
      <span className="status-dot" aria-hidden="true" />
      {statusLabels[status] || status}
    </span>
  )
}

export function RiskBadge({ risk }) {
  return <span className={`risk-badge risk-${String(risk || 'medium').toLowerCase()}`}>{risk || 'medium'}</span>
}
