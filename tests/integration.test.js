const path = require('path')
const http = require('http')
require('../server/node_modules/dotenv').config({
  path: path.join(__dirname, '..', 'server', '.env'),
})
process.env.INTERNAL_DEMO_SECRET = 'integration-internal-secret'
process.env.VERIFICATION_ALLOWLIST =
  'api-gateway,payment-service,notification-service,worker-cluster,analytics-service,authentication-service,reporting-service,cache-service'

const mongoose = require('../server/node_modules/mongoose')
const request = require('supertest')
const app = require('../server/app')
const User = require('../server/models/User')
const Change = require('../server/models/Change')
const Audit = require('../server/models/Audit')
const Verification = require('../server/models/Verification')
const DemoServiceState = require('../server/models/DemoServiceState')
const InfrastructureService = require('../server/models/InfrastructureService')
const { executeHttpVerification } = require('../server/verification/engine')
const { getRegisteredTarget } = require('../server/verification/targets')
const { signAccessToken } = require('../server/auth/jwt')

function isolatedMongoUri() {
  const uri = process.env.MONGODB_URI
  if (!uri) return null
  if (uri.includes('?')) {
    return uri.replace(/\/[^/?]+(\?|$)/, '/putback_integration_test$1')
  }

  return uri.replace(/\/[^/]+$/, '/putback_integration_test')
}

function changeId(change) {
  return change._id || change.id
}

describe('PutBack Phase 5 integration', () => {
  let apiServer
  let engineerToken
  let leadToken
  let engineerId
  let leadId
  let engineerChange
  let timeoutServer
  let redirectServer
  let invalidServer

  beforeAll(async () => {
    const uri = isolatedMongoUri()
    if (!uri) throw new Error('MONGODB_URI is required for integration tests')
    await mongoose.connect(uri)
    await Promise.all([
      User.deleteMany({}),
      Change.deleteMany({}),
      Audit.deleteMany({}),
      Verification.deleteMany({}),
      DemoServiceState.deleteMany({}),
      InfrastructureService.deleteMany({}),
    ])

    apiServer = app.listen(0)
    await new Promise((resolve) => apiServer.once('listening', resolve))
    process.env.PORT = String(apiServer.address().port)

    timeoutServer = http.createServer((req, res) => setTimeout(() => res.end('{}'), 1000))
    redirectServer = http.createServer((req, res) => {
      res.writeHead(302, { Location: '/elsewhere' })
      res.end()
    })
    invalidServer = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('not-json')
    })
    await Promise.all([
      new Promise((resolve) => timeoutServer.listen(0, '127.0.0.1', resolve)),
      new Promise((resolve) => redirectServer.listen(0, '127.0.0.1', resolve)),
      new Promise((resolve) => invalidServer.listen(0, '127.0.0.1', resolve)),
    ])
  })

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({}),
      Change.deleteMany({}),
      Audit.deleteMany({}),
      Verification.deleteMany({}),
      DemoServiceState.deleteMany({}),
      InfrastructureService.deleteMany({}),
    ])
    if (apiServer) await new Promise((resolve) => apiServer.close(resolve))
    await Promise.all([
      timeoutServer ? new Promise((resolve) => timeoutServer.close(resolve)) : null,
      redirectServer ? new Promise((resolve) => redirectServer.close(resolve)) : null,
      invalidServer ? new Promise((resolve) => invalidServer.close(resolve)) : null,
    ])
    await mongoose.disconnect()
  })

  test('registers engineer and lead and isolates demo state', async () => {
    const engineerResponse = await request(app).post('/api/auth/register').send({
      fullName: 'Phase Engineer',
      email: 'phase-engineer@test.invalid',
      password: 'StrongPass123!',
      role: 'engineer',
    })
    const leadRegistrationAttempt = await request(app).post('/api/auth/register').send({
      fullName: 'Phase Lead',
      email: 'phase-lead@test.invalid',
      password: 'StrongPass123!',
      role: 'team_lead',
    })
    expect(engineerResponse.status).toBe(201)
    expect(leadRegistrationAttempt.status).toBe(201)
    expect(leadRegistrationAttempt.body.data.user.role).toBe('engineer')
    engineerToken = engineerResponse.body.data.token
    engineerId = engineerResponse.body.data.user.id
    const lead = await User.create({
      fullName: 'Phase Lead',
      email: 'phase-lead-fixture@test.invalid',
      password: 'StrongPass123!',
      role: 'team_lead',
    })
    leadToken = signAccessToken(lead)
    leadId = lead.id

    const engineerServices = await request(app)
      .get('/api/demo/services')
      .set('Authorization', `Bearer ${engineerToken}`)
    const leadServices = await request(app)
      .get('/api/demo/services')
      .set('Authorization', `Bearer ${leadToken}`)
    expect(engineerServices.status).toBe(200)
    expect(engineerServices.body.data).toHaveLength(8)
    expect(leadServices.body.data).toHaveLength(8)

    await request(app)
      .patch('/api/demo/services/api-gateway')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ debugEnabled: true })
    const engineerGateway = await DemoServiceState.findOne({
      owner: engineerId,
      serviceKey: 'api-gateway',
    })
    const leadGateway = await DemoServiceState.findOne({
      owner: leadId,
      serviceKey: 'api-gateway',
    })
    expect(engineerGateway.debugEnabled).toBe(true)
    expect(leadGateway.debugEnabled).toBe(false)
  })

  test('creates an active temporary change with an immutable revert condition', async () => {
    await InfrastructureService.create({
      name: 'API Gateway',
      key: 'api-gateway',
      target: 'api-gateway',
      description: 'Integration test service catalog entry',
      healthUrl: 'http://127.0.0.1/api/demo/internal/services/api-gateway/snapshot',
      environment: 'production',
      criticality: 'critical',
      active: true,
    })
    const response = await request(app)
      .post('/api/changes')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        title: 'Temporary API Gateway debug',
        description: 'Evidence-based revert test',
        reason: 'Enable diagnostics during a controlled integration check.',
        riskLevel: 'critical',
        changeType: 'debug_logging',
        target: 'api-gateway',
        currentValue: 'debug',
        previousValue: 'info',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        rollbackInstructions: 'Disable API Gateway debug logging',
        revertCondition: {
          field: 'debugEnabled',
          expectedValue: false,
          baselineValue: false,
        },
      })
    expect(response.status).toBe(201)
    expect(response.body.data.status).toBe('active')
    engineerChange = response.body.data
  })

  test('filters changes by risk, service and service environment', async () => {
    const response = await request(app)
      .get('/api/changes?riskLevel=critical&target=api-gateway&environment=production')
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(response.status).toBe(200)
    expect(response.body.data.map((change) => changeId(change))).toContain(changeId(engineerChange))
    expect(response.body.data.every((change) => change.riskLevel === 'critical')).toBe(true)

    const invalid = await request(app)
      .get('/api/changes?riskLevel=urgent')
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(invalid.status).toBe(400)
  })

  test('allows owners to update permitted details and audits the change', async () => {
    const response = await request(app)
      .patch(`/api/changes/${changeId(engineerChange)}`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        reason: 'Extend diagnostic context while preserving the original baseline.',
        riskLevel: 'high',
        description: 'Updated operational context',
      })
    expect(response.status).toBe(200)
    expect(response.body.data.reason).toContain('diagnostic context')
    expect(response.body.data.riskLevel).toBe('high')
    expect(await Audit.countDocuments({ changeId: changeId(engineerChange), action: 'change_updated' })).toBe(1)
  })

  test('failed verification remains active and is persisted with evidence', async () => {
    const response = await request(app)
      .post(`/api/changes/${changeId(engineerChange)}/verify`)
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(response.status).toBe(200)
    expect(response.body.data.verification.passed).toBe(false)
    const stored = await Change.findById(changeId(engineerChange))
    expect(stored.status).toBe('active')
    expect(await Verification.countDocuments({ changeId: stored._id })).toBe(1)
  })

  test('successful verification closes the change as closed_verified', async () => {
    await request(app)
      .patch('/api/demo/services/api-gateway')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ debugEnabled: false })
    const response = await request(app)
      .post(`/api/changes/${changeId(engineerChange)}/verify`)
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(response.status).toBe(200)
    expect(response.body.data.verification.passed).toBe(true)
    const stored = await Change.findById(changeId(engineerChange))
    expect(stored.status).toBe('closed_verified')
    expect(await Verification.countDocuments({ changeId: stored._id })).toBe(2)
  })

  test('verification history and global audit show both attempts', async () => {
    const history = await request(app)
      .get(`/api/changes/${changeId(engineerChange)}/verifications`)
      .set('Authorization', `Bearer ${engineerToken}`)
    const globalVerifications = await request(app)
      .get('/api/verifications')
      .set('Authorization', `Bearer ${engineerToken}`)
    const audit = await request(app)
      .get(`/api/audit?changeId=${changeId(engineerChange)}`)
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(history.body.data).toHaveLength(2)
    expect(globalVerifications.body.data).toHaveLength(2)
    expect(audit.body.data.length).toBeGreaterThanOrEqual(4)
  })

  test('duplicate closure and unauthorized verification are rejected', async () => {
    const duplicate = await request(app)
      .post(`/api/changes/${changeId(engineerChange)}/verify`)
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(duplicate.status).toBe(409)
    const unauthorized = await request(app).post(
      `/api/changes/${changeId(engineerChange)}/verify`,
    )
    expect(unauthorized.status).toBe(401)
  })

  test('request timeout is reported as a failed result', async () => {
    const timeoutUrl = `http://127.0.0.1:${timeoutServer.address().port}/slow`
    const result = await executeHttpVerification(
      timeoutUrl,
      'debugEnabled',
      false,
      { timeoutMs: 30 },
    )
    expect(result.passed).toBe(false)
    expect(result.failureReason).toContain('timed out')
  })

  test('redirect, invalid JSON, and untrusted targets are rejected', async () => {
    const redirectUrl = `http://127.0.0.1:${redirectServer.address().port}/start`
    const redirectResult = await executeHttpVerification(
      redirectUrl,
      'debugEnabled',
      false,
    )
    expect(redirectResult.failureReason).toBe('Redirects are rejected')

    const invalidUrl = `http://127.0.0.1:${invalidServer.address().port}/invalid`
    const invalidResult = await executeHttpVerification(
      invalidUrl,
      'debugEnabled',
      false,
    )
    expect(invalidResult.failureReason).toContain('expected JSON')
    expect(getRegisteredTarget('external-service')).toBeNull()
  })

  test('concurrent verification allows one success and rejects duplicate closure', async () => {
    await request(app)
      .patch('/api/demo/services/payment-service')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ maintenanceEnabled: false })
    const create = await request(app)
      .post('/api/changes')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        title: 'Concurrent revert',
        reason: 'Confirm only one verifier can close a temporary change.',
        changeType: 'maintenance_mode',
        target: 'payment-service',
        currentValue: 'maintenance-off',
        previousValue: 'maintenance-on',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        revertCondition: {
          field: 'maintenanceEnabled',
          expectedValue: false,
          baselineValue: false,
        },
      })
    expect(create.status).toBe(201)
    const concurrent = await Promise.all([
      request(app)
        .post(`/api/changes/${changeId(create.body.data)}/verify`)
        .set('Authorization', `Bearer ${engineerToken}`),
      request(app)
        .post(`/api/changes/${changeId(create.body.data)}/verify`)
        .set('Authorization', `Bearer ${engineerToken}`),
    ])
    expect(concurrent.map((item) => item.status).sort()).toEqual([200, 409])
    expect(await Change.findById(changeId(create.body.data)).then((change) => change.status))
      .toBe('closed_verified')
  })

  test('engineer cannot force-close and lead can close manually', async () => {
    const create = await request(app)
      .post('/api/changes')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        title: 'Lead closure test',
        reason: 'Exercise the lead-only manual closure workflow.',
        changeType: 'feature_flag',
        target: 'notification-service',
        currentValue: 'off',
        previousValue: 'on',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        revertCondition: {
          field: 'featureFlagEnabled',
          expectedValue: false,
          baselineValue: false,
        },
      })
    const engineerForce = await request(app)
      .post(`/api/changes/${changeId(create.body.data)}/force-close`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ reason: 'This should be rejected' })
    expect(engineerForce.status).toBe(403)
    const leadForce = await request(app)
      .post(`/api/changes/${changeId(create.body.data)}/force-close`)
      .set('Authorization', `Bearer ${leadToken}`)
      .send({ reason: 'Manual incident closure after external rollback' })
    expect(leadForce.status).toBe(200)
    expect(leadForce.body.data.change.status).toBe('closed_unverified')
  })

  test('extension approval and rejection persist decisions', async () => {
    const create = await request(app)
      .post('/api/changes')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        title: 'Extension workflow',
        reason: 'Extend the worker capacity while the rollout is evaluated.',
        changeType: 'server_replicas',
        target: 'worker-cluster',
        currentValue: '4',
        previousValue: '2',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        revertCondition: {
          field: 'replicaCount',
          expectedValue: 4,
          baselineValue: 4,
        },
      })
    const first = await request(app)
      .post(`/api/changes/${changeId(create.body.data)}/extensions`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        newExpiresAt: new Date(Date.now() + 172800000).toISOString(),
        reason: 'Need additional time to validate the worker rollout',
      })
    expect(first.status).toBe(201)
    const extensionId = first.body.data.extensionRequest._id
    const approve = await request(app)
      .patch(`/api/extensions/${extensionId}/review`)
      .set('Authorization', `Bearer ${leadToken}`)
      .send({ action: 'approve', notes: 'Approved for operational validation' })
    expect(approve.status).toBe(200)

    const second = await request(app)
      .post(`/api/changes/${changeId(create.body.data)}/extensions`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        newExpiresAt: new Date(Date.now() + 259200000).toISOString(),
        reason: 'Need another short validation window',
      })
    const reject = await request(app)
      .patch(`/api/extensions/${second.body.data.extensionRequest._id}/review`)
      .set('Authorization', `Bearer ${leadToken}`)
      .send({ action: 'reject', notes: 'Testing window is complete' })
    expect(reject.status).toBe(200)
  })

  test('audit event persistence remains intact', async () => {
    expect(await Audit.countDocuments()).toBeGreaterThanOrEqual(10)
  })

  test('dashboard analytics reflect MongoDB counts and exclude manual closures from verified', async () => {
    const now = new Date()
    await Change.create({
      title: 'Expired active analytics fixture',
      changeType: 'debug_logging',
      target: 'api-gateway',
      currentValue: 'enabled',
      previousValue: 'disabled',
      owner: engineerId,
      requestedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() - 60 * 60 * 1000),
      status: 'active',
      riskLevel: 'high',
      revertCondition: {
        field: 'debugEnabled',
        expectedValue: false,
        baselineValue: false,
      },
    })

    const summaryResponse = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${leadToken}`)
    expect(summaryResponse.status).toBe(200)
    const summary = summaryResponse.body.data
    expect(summary.totalChanges).toBe(await Change.countDocuments())
    expect(summary.verifiedClosures).toBe(
      await Change.countDocuments({ status: 'closed_verified' }),
    )
    expect(summary.unverifiedClosures).toBe(
      await Change.countDocuments({ status: 'closed_unverified' }),
    )
    expect(summary.overdueChanges).toBeGreaterThanOrEqual(1)

    const engineerSummary = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${engineerToken}`)
    expect(engineerSummary.body.data.totalChanges).toBe(
      await Change.countDocuments({ owner: engineerId }),
    )

    for (const endpoint of [
      '/api/dashboard/trends',
      '/api/dashboard/risk-distribution',
      '/api/dashboard/upcoming-expiries',
      '/api/dashboard/recent-activity',
      '/api/dashboard/service-breakdown',
    ]) {
      const response = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${leadToken}`)
      expect(response.status).toBe(200)
      expect(Array.isArray(response.body.data) || typeof response.body.data === 'object').toBe(true)
    }
  })
})
