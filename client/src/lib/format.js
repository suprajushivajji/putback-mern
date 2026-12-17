export function formatDate(value, options = {}) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...options,
  }).format(date)
}

export function timeUntil(value) {
  const remaining = new Date(value).getTime() - Date.now()
  if (!Number.isFinite(remaining)) return 'No expiry'
  if (remaining < 0) return `${Math.ceil(Math.abs(remaining) / 86400000)}d overdue`
  const days = Math.floor(remaining / 86400000)
  const hours = Math.floor((remaining % 86400000) / 3600000)
  if (days) return `${days}d ${hours}h remaining`
  const minutes = Math.max(1, Math.floor((remaining % 3600000) / 60000))
  return `${hours}h ${minutes}m remaining`
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'PB'
}

export function apiError(error, fallback = 'Something went wrong. Please try again.') {
  return error.response?.data?.error?.message || error.message || fallback
}
