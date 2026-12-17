function validateRuntimeEnvironment(environment) {
  if (environment.NODE_ENV !== 'production') return

  const required = ['MONGODB_URI', 'JWT_SECRET', 'INTERNAL_DEMO_SECRET', 'CLIENT_URL']
  const missing = required.filter((name) => !environment[name]?.trim())
  if (missing.length) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}.`)
  }

  if (Buffer.byteLength(environment.JWT_SECRET) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes in production.')
  }
  if (Buffer.byteLength(environment.INTERNAL_DEMO_SECRET) < 32) {
    throw new Error('INTERNAL_DEMO_SECRET must contain at least 32 bytes in production.')
  }
  if (!/^mongodb(?:\+srv)?:\/\//.test(environment.MONGODB_URI)) {
    throw new Error('MONGODB_URI must be a MongoDB connection string in production.')
  }

  const origins = environment.CLIENT_URL.split(',').map((origin) => origin.trim())
  if (origins.some((origin) => {
    try {
      const parsed = new URL(origin)
      return parsed.protocol !== 'https:' || parsed.origin !== origin
    } catch {
      return true
    }
  })) {
    throw new Error('CLIENT_URL must contain only HTTPS origins in production.')
  }

  const proxyHops = Number(environment.TRUST_PROXY_HOPS)
  if (!Number.isInteger(proxyHops) || proxyHops < 1 || proxyHops > 5) {
    throw new Error('TRUST_PROXY_HOPS must match the production reverse-proxy topology.')
  }
}

function validateProductionDatabaseName(environment, databaseName) {
  if (environment.NODE_ENV === 'production' && databaseName !== 'putback_prod') {
    throw new Error('Production MongoDB database must be exactly putback_prod.')
  }
}

module.exports = { validateRuntimeEnvironment, validateProductionDatabaseName }
