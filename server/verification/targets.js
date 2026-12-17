const DEMO_KEYS = [
  'api-gateway',
  'payment-service',
  'notification-service',
  'worker-cluster',
  'analytics-service',
  'authentication-service',
  'reporting-service',
  'cache-service',
]

function getTargetRegistry() {
  const port = Number(process.env.PORT) || 5000
  return Object.fromEntries(
    DEMO_KEYS.map((key) => [
      key,
      `http://127.0.0.1:${port}/api/demo/internal/services/${key}/snapshot`,
    ]),
  )
}

function getAllowlist() {
  const configured = process.env.VERIFICATION_ALLOWLIST
  if (configured?.trim()) {
    return new Set(
      configured
        .split(',')
        .map((entry) => entry.trim())
        .filter((entry) => entry && DEMO_KEYS.includes(entry)),
    )
  }
  return new Set(DEMO_KEYS)
}

function getRegisteredTarget(serviceKey) {
  if (!DEMO_KEYS.includes(serviceKey) || !getAllowlist().has(serviceKey)) return null
  const url = getTargetRegistry()[serviceKey]
  const parsed = new URL(url)
  if (parsed.protocol !== 'http:' || parsed.hostname !== '127.0.0.1') return null
  return parsed.toString()
}

module.exports = { DEMO_KEYS, getTargetRegistry, getAllowlist, getRegisteredTarget }
