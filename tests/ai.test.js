const path = require('path')
require('../server/node_modules/dotenv').config({
  path: path.join(__dirname, '..', 'server', '.env'),
})

const mongoose = require('../server/node_modules/mongoose')
const request = require('supertest')
const app = require('../server/app')
const AIAnalysis = require('../server/models/AIAnalysis')
const AIUsage = require('../server/models/AIUsage')
const User = require('../server/models/User')
const Change = require('../server/models/Change')
const Audit = require('../server/models/Audit')
const { signAccessToken } = require('../server/auth/jwt')

function isolatedMongoUri() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is required for AI integration tests')
  const testUri = uri.includes('?')
    ? uri.replace(/\/[^/?]+(\?|$)/, '/putback_ai_test$1')
    : uri.replace(/\/[^/]+$/, '/putback_ai_test')
  if (!/\/putback_ai_test(?:\?|$)/.test(testUri)) {
    throw new Error('AI tests refused to connect without the isolated putback_ai_test database')
  }
  return testUri
}

const validRiskResult = {
  riskLevel: 'medium',
  explanation: 'The saved change is scoped to one registered service.',
  precautions: ['Keep the rollback window short.'],
  remediationActions: ['Review the change with its owner.'],
}

function providerResponse(content, status = 200) {
  return new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify(content) } }],
  }), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('PutBack optional AI integration', () => {
  let token
  let otherToken
  let rateToken
  let userId
  let otherUserId
  let changeId
  let overdueChangeId
  let originalFetch
  let originalEnvironment

  beforeAll(async () => {
    await mongoose.connect(isolatedMongoUri())
    if (mongoose.connection.name !== 'putback_ai_test') {
      throw new Error('AI tests connected to an unexpected database')
    }

    await Promise.all([
      AIAnalysis.deleteMany({}),
      AIUsage.deleteMany({}),
      User.deleteMany({}),
      Change.deleteMany({}),
      Audit.deleteMany({}),
    ])

    const [user, otherUser, rateUser] = await Promise.all([
      User.create({
        fullName: 'AI Test Engineer',
        email: 'ai-engineer@test.invalid',
        password: 'StrongPass123!',
        role: 'engineer',
      }),
      User.create({
        fullName: 'AI Other Engineer',
        email: 'ai-other@test.invalid',
        password: 'StrongPass123!',
        role: 'engineer',
      }),
      User.create({
        fullName: 'AI Rate Limit Engineer',
        email: 'ai-rate-limit@test.invalid',
        password: 'StrongPass123!',
        role: 'engineer',
      }),
    ])
    userId = user.id
    otherUserId = otherUser.id
    token = signAccessToken(user)
    otherToken = signAccessToken(otherUser)
    rateToken = signAccessToken(rateUser)

    const [change, overdueChange] = await Promise.all([
      Change.create({
        title: 'Temporary gateway diagnostics',
        description: 'Enable extra diagnostics during an incident review.',
        reason: 'Inspect a latency regression.',
        changeType: 'debug_logging',
        target: 'api-gateway',
        currentValue: 'debug',
        previousValue: 'info',
        owner: user._id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        status: 'active',
        riskLevel: 'medium',
        rollbackInstructions: 'Disable debug logging and confirm the gateway is healthy.',
        revertCondition: { field: 'debugEnabled', expectedValue: false, baselineValue: false },
      }),
      Change.create({
        title: 'Overdue notification flag',
        description: 'Temporary notification rollout flag.',
        reason: 'Review delivery behavior.',
        changeType: 'feature_flag',
        target: 'notification-service',
        currentValue: 'enabled',
        previousValue: 'disabled',
        owner: user._id,
        expiresAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        status: 'overdue',
        riskLevel: 'high',
        rollbackInstructions: 'Disable the notification feature flag.',
        revertCondition: { field: 'featureFlagEnabled', expectedValue: false, baselineValue: false },
      }),
    ])
    changeId = change.id
    overdueChangeId = overdueChange.id
    await Audit.create({
      changeId: overdueChange._id,
      action: 'created',
      actor: user._id,
      details: 'Created synthetic AI test event',
      synthetic: true,
    })
  })

  beforeEach(async () => {
    await Promise.all([AIAnalysis.deleteMany({}), AIUsage.deleteMany({})])
    originalFetch = global.fetch
    originalEnvironment = {
      OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
      OPENROUTER_BASE_URL: process.env.OPENROUTER_BASE_URL,
      OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
      OPENROUTER_DAILY_GLOBAL_LIMIT: process.env.OPENROUTER_DAILY_GLOBAL_LIMIT,
      OPENROUTER_TIMEOUT_MS: process.env.OPENROUTER_TIMEOUT_MS,
    }
    process.env.OPENROUTER_API_KEY = 'test-key-not-a-credential'
    process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1'
    process.env.OPENROUTER_MODEL = 'openrouter/free'
    process.env.OPENROUTER_DAILY_GLOBAL_LIMIT = '10'
    process.env.OPENROUTER_TIMEOUT_MS = '100'
    global.fetch = jest.fn().mockResolvedValue(providerResponse(validRiskResult))
  })

  afterEach(() => {
    global.fetch = originalFetch
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })

  afterAll(async () => {
    await Promise.all([
      AIAnalysis.deleteMany({}),
      AIUsage.deleteMany({}),
      User.deleteMany({}),
      Change.deleteMany({}),
      Audit.deleteMany({}),
    ])
    await mongoose.disconnect()
  })

  test('validates, persists and caches a successful free-model response', async () => {
    const first = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })
    expect(first.status).toBe(200)
    expect(first.body.data.source).toBe('openrouter_ai')
    expect(first.body.data.riskLevel).toBe('medium')
    expect(first.body.data.modelUsed).toBe('openrouter/free')
    expect(await AIAnalysis.countDocuments({ requestingUser: userId, source: 'openrouter_ai' })).toBe(1)

    const second = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })
    expect(second.status).toBe(200)
    expect(second.body.data.cached).toBe(true)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  test('sends allowlisted metadata but no free-text change values to OpenRouter', async () => {
    const privateMarkers = [
      'PRIVATE_TITLE_SENTINEL',
      'PRIVATE_DESCRIPTION_SENTINEL',
      'PRIVATE_REASON_SENTINEL',
      'PRIVATE_CURRENT_VALUE_SENTINEL',
      'PRIVATE_PREVIOUS_VALUE_SENTINEL',
      'PRIVATE_ROLLBACK_SENTINEL',
      'PRIVATE_EXPECTED_VALUE_SENTINEL',
    ]
    const change = await Change.findById(changeId).lean()
    try {
      await Change.updateOne(
        { _id: changeId },
        {
          $set: {
            title: privateMarkers[0],
            description: privateMarkers[1],
            reason: privateMarkers[2],
            currentValue: privateMarkers[3],
            previousValue: privateMarkers[4],
            rollbackInstructions: privateMarkers[5],
            'revertCondition.expectedValue': privateMarkers[6],
          },
        },
      )

      const response = await request(app)
        .post('/api/ai/risk-analysis')
        .set('Authorization', `Bearer ${token}`)
        .send({ changeId })

      expect(response.status).toBe(200)
      const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body)
      const prompt = requestBody.messages[1].content
      for (const marker of privateMarkers) expect(prompt).not.toContain(marker)
      expect(prompt).toContain('"changeType":"debug_logging"')
      expect(prompt).toContain('"target":"api-gateway"')
      expect(prompt).toContain('"field":"debugEnabled"')
    } finally {
      await Change.updateOne({ _id: changeId }, {
        $set: {
          title: change.title,
          description: change.description,
          reason: change.reason,
          currentValue: change.currentValue,
          previousValue: change.previousValue,
          rollbackInstructions: change.rollbackInstructions,
          revertCondition: change.revertCondition,
        },
      })
    }
  })

  test('uses deterministic fallback when the API key is missing', async () => {
    delete process.env.OPENROUTER_API_KEY
    const response = await request(app)
      .post('/api/ai/rollback-plan')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe('missing_api_key')
    expect(response.body.data.rollbackInstructions).toContain('Disable debug logging and confirm the gateway is healthy.')
    expect(global.fetch).not.toHaveBeenCalled()
    expect(await AIAnalysis.countDocuments({ source: 'rule_based' })).toBe(1)
  })

  test('falls back on malformed structured output', async () => {
    global.fetch.mockResolvedValue(providerResponse({
      riskLevel: 'extreme',
      explanation: 'invalid enum',
      precautions: ['Review the change.'],
      remediationActions: ['Review the change.'],
    }))
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe('invalid_response')
  })

  test('times out without retrying and returns a rule-based recommendation', async () => {
    process.env.OPENROUTER_TIMEOUT_MS = '10'
    global.fetch = jest.fn((_url, options) => new Promise((resolve, reject) => {
      const onAbort = () => {
        const error = new Error('aborted')
        error.name = 'AbortError'
        reject(error)
      }
      if (options.signal.aborted) onAbort()
      else options.signal.addEventListener('abort', onAbort, { once: true })
    }))
    const response = await request(app)
      .post('/api/ai/verification-recommendation')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe('timeout')
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['user', 5],
    ['global', 10],
  ])('honors an exhausted %s daily quota', async (scope, count) => {
    const day = new Date().toISOString().slice(0, 10)
    const key = scope === 'user' ? `user:${userId}:${day}` : `global:${day}`
    await AIUsage.create({ key, count, expiresAt: new Date(Date.now() + 90 * 86400000) })
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe(`${scope}_daily_limit_reached`)
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('rejects a configured paid model without calling the provider', async () => {
    process.env.OPENROUTER_MODEL = 'some-paid-model'
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe('paid_model_not_allowed')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('rejects provider URLs with an explicit port without calling the provider', async () => {
    process.env.OPENROUTER_BASE_URL = 'https://openrouter.ai:8443/api/v1'
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe('invalid_provider_url')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test.each([
    [402, 'provider_quota_exceeded'],
    [429, 'provider_rate_limited'],
  ])('uses the rule fallback for provider HTTP %s without retrying', async (status, reason) => {
    global.fetch.mockResolvedValue(providerResponse({}, status))
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId })

    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(response.body.data.fallbackReason).toBe(reason)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  test('returns rule-based overdue and audit summaries when AI is unavailable', async () => {
    delete process.env.OPENROUTER_API_KEY
    const overdue = await request(app)
      .post('/api/ai/overdue-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId: overdueChangeId })
    const summary = await request(app)
      .post('/api/ai/change-summary')
      .set('Authorization', `Bearer ${token}`)
      .send({ changeId: overdueChangeId })

    expect(overdue.body.data.source).toBe('rule_based')
    expect(overdue.body.data.remediationActions.length).toBeGreaterThan(0)
    expect(summary.body.data.source).toBe('rule_based')
    expect(summary.body.data.keyEvents[0]).toContain('[synthetic]')
  })

  test('status is configuration-only and never returns the provider key', async () => {
    const response = await request(app)
      .get('/api/ai/status')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
    expect(response.body.data.available).toBe(true)
    expect(JSON.stringify(response.body)).not.toContain('test-key-not-a-credential')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('supports pre-creation draft analysis without persisting user-supplied URLs', async () => {
    delete process.env.OPENROUTER_API_KEY
    const response = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${token}`)
      .send({
        draft: {
          title: 'Temporary cache diagnostics',
          changeType: 'debug_logging',
          target: 'cache-service',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          revertCondition: { field: 'debugEnabled', expectedValue: false },
        },
      })
    expect(response.status).toBe(200)
    expect(response.body.data.source).toBe('rule_based')
    expect(await AIAnalysis.countDocuments({ requestingUser: userId, changeId: null })).toBe(1)
  })

  test('rejects unauthorized users and enforces a short-window request limit', async () => {
    const unauthorized = await request(app)
      .post('/api/ai/risk-analysis')
      .send({ changeId })
    expect(unauthorized.status).toBe(401)

    const forbidden = await request(app)
      .post('/api/ai/risk-analysis')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ changeId })
    expect(forbidden.status).toBe(403)

    const responses = []
    for (let index = 0; index < 31; index += 1) {
      responses.push(await request(app)
        .get('/api/ai/status')
        .set('Authorization', `Bearer ${rateToken}`))
    }
    expect(responses.slice(0, 30).every((response) => response.status === 200)).toBe(true)
    expect(responses[30].status).toBe(429)
    expect(responses[30].body.error.code).toBe('AI_RATE_LIMITED')
  })
})
