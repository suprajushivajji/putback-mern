module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js', '<rootDir>/server/**/*.test.js'],
  modulePathIgnorePatterns: ['<rootDir>/putback-deploy/'],
  collectCoverageFrom: ['server/**/*.js', '!server/index.js', '!server/scripts/**'],
  testTimeout: 30000,
}
