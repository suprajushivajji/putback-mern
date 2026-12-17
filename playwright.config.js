const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: './client/e2e',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev --prefix client -- --host localhost',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
})
