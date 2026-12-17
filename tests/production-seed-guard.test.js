const {
  expectedDatabase,
  validateProductionSeedEnvironment,
  isProductionDatabaseConfirmed,
} = require('../server/scripts/seed-production')

describe('production seed safety guards', () => {
  test('requires production mode and an explicit production MongoDB URI', () => {
    expect(() => validateProductionSeedEnvironment({
      NODE_ENV: 'development',
      MONGODB_PROD_URI: 'mongodb://localhost/putback_prod',
    })).toThrow('NODE_ENV=production')

    expect(() => validateProductionSeedEnvironment({
      NODE_ENV: 'production',
      MONGODB_PROD_URI: '',
    })).toThrow('MONGODB_PROD_URI')

    expect(() => validateProductionSeedEnvironment({
      NODE_ENV: 'production',
      MONGODB_PROD_URI: 'https://example.invalid',
    })).toThrow('MongoDB connection string')
  })

  test('accepts only the exact production database name as confirmation', () => {
    expect(isProductionDatabaseConfirmed(expectedDatabase)).toBe(true)
    expect(isProductionDatabaseConfirmed('PutBack_Prod')).toBe(false)
    expect(isProductionDatabaseConfirmed('')).toBe(false)
  })
})
