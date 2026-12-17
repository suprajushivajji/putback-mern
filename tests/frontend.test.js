const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const express = require('../server/node_modules/express')
const request = require('supertest')
const mountClientApp = require('../server/lib/frontend')

describe('single-service frontend hosting', () => {
  let app
  let buildDirectory

  beforeAll(() => {
    buildDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'putback-client-'))
    fs.mkdirSync(path.join(buildDirectory, 'assets'))
    fs.writeFileSync(path.join(buildDirectory, 'index.html'), '<!doctype html><title>PutBack</title>')
    fs.writeFileSync(path.join(buildDirectory, 'assets', 'app.js'), 'window.putback = true')

    app = express()
    app.get('/api/health', (req, res) => res.json({ success: true }))
    mountClientApp(app, buildDirectory)
    app.use((req, res) => res.status(404).json({ success: false }))
  })

  afterAll(() => {
    fs.rmSync(buildDirectory, { recursive: true, force: true })
  })

  test('serves React Router paths from the SPA entry point', async () => {
    const response = await request(app).get('/changes/new').set('Accept', 'text/html')

    expect(response.status).toBe(200)
    expect(response.text).toContain('<title>PutBack</title>')
  })

  test('serves compiled assets and leaves API paths to Express', async () => {
    const asset = await request(app).get('/assets/app.js')
    const health = await request(app).get('/api/health')
    const unknownApi = await request(app).get('/api/not-a-route')

    expect(asset.status).toBe(200)
    expect(asset.text).toContain('window.putback')
    expect(health.body).toEqual({ success: true })
    expect(unknownApi.status).toBe(404)
    expect(unknownApi.type).toMatch(/json/)
  })
})
