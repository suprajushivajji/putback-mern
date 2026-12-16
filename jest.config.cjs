module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/server/**/*.test.js'],
  collectCoverageFrom: ['server/**/*.js', '!server/index.js', '!server/scripts/**'],
}
