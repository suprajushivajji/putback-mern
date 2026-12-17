const {
  validateRuntimeEnvironment,
  validateProductionDatabaseName,
} = require('../server/config/runtime')

describe('production runtime configuration', () => {
  const validEnvironment = {
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb+srv://example.invalid/putback_prod',
    JWT_SECRET: 'a'.repeat(32),
    INTERNAL_DEMO_SECRET: 'b'.repeat(32),
    CLIENT_URL: 'https://putback.example',
    TRUST_PROXY_HOPS: '1',
  }

  test('accepts a complete Render-style production configuration', () => {
    expect(() => validateRuntimeEnvironment(validEnvironment)).not.toThrow()
    expect(() => validateProductionDatabaseName(validEnvironment, 'putback_prod')).not.toThrow()
  })

  test('rejects insecure origins, missing proxy topology, and unintended production databases', () => {
    expect(() => validateRuntimeEnvironment({
      ...validEnvironment,
      CLIENT_URL: 'http://putback.example',
    })).toThrow('HTTPS origins')

    expect(() => validateRuntimeEnvironment({
      ...validEnvironment,
      TRUST_PROXY_HOPS: '0',
    })).toThrow('TRUST_PROXY_HOPS')

    expect(() => validateProductionDatabaseName(validEnvironment, 'PutBack')).toThrow('putback_prod')
  })
})
