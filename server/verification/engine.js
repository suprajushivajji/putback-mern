const { getRegisteredTarget } = require('./targets')

function httpError(statusCode, code, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

function validateObservedPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid HTTP response: expected a JSON object')
  }
  const data = payload.data || payload
  for (const field of [
    'debugEnabled',
    'maintenanceEnabled',
    'featureFlagEnabled',
    'replicaCount',
  ]) {
    if (!Object.prototype.hasOwnProperty.call(data, field)) {
      throw new Error(`Invalid HTTP response: missing ${field}`)
    }
  }
  if (
    typeof data.debugEnabled !== 'boolean' ||
    typeof data.maintenanceEnabled !== 'boolean' ||
    typeof data.featureFlagEnabled !== 'boolean' ||
    !Number.isInteger(data.replicaCount)
  ) {
    throw new Error('Invalid HTTP response: invalid schema')
  }
  return data
}

async function executeHttpVerification(url, expectedField, expectedValue, options = {}) {
  if (url) {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw httpError(400, 'UNTRUSTED_TARGET', 'Untrusted verification target')
    }
  }

  const startedAt = Date.now()
  const timeoutMs = options.timeoutMs || Number(process.env.VERIFICATION_TIMEOUT_MS) || 5000
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  let response
  let responseText = ''

  try {
    response = await (options.fetchImpl || fetch)(url, {
      method: 'GET',
      redirect: 'manual',
      headers: options.headers || {},
      signal: controller.signal,
    })
  } catch (error) {
    clearTimeout(timeout)
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: null,
      durationMs: Date.now() - startedAt,
      failureReason:
        error.name === 'AbortError'
          ? `Verification timed out after ${timeoutMs}ms`
          : `Network failure: ${error.message}`,
    }
  }

  clearTimeout(timeout)
  if (response.status >= 300 && response.status < 400) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: 'Redirects are rejected',
    }
  }
  if (!response.ok) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: `HTTP verification returned status ${response.status}`,
    }
  }

  const contentLength = Number(response.headers?.get?.('content-length') || 0)
  if (contentLength > 1024 * 1024) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: 'HTTP response exceeded 1MB',
    }
  }

  try {
    responseText = await response.text()
  } catch (error) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: `Unable to read HTTP response: ${error.message}`,
    }
  }

  if (Buffer.byteLength(responseText, 'utf8') > 1024 * 1024) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: 'HTTP response exceeded 1MB',
    }
  }

  let payload
  try {
    payload = JSON.parse(responseText)
  } catch {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: 'Invalid HTTP response: expected JSON',
    }
  }

  let observed
  try {
    observed = validateObservedPayload(payload)
  } catch (error) {
    return {
      passed: false,
      expectedValue,
      actualObservedValue: null,
      httpStatus: response.status,
      durationMs: Date.now() - startedAt,
      failureReason: error.message,
    }
  }

  const actualValue = observed[expectedField]
  const passed = actualValue === expectedValue
  return {
    passed,
    expectedValue,
    actualObservedValue: actualValue,
    httpStatus: response.status,
    durationMs: Date.now() - startedAt,
    failureReason: passed ? null : `Observed ${expectedField}=${JSON.stringify(actualValue)}, expected ${JSON.stringify(expectedValue)}`,
  }
}

function executeRegisteredVerification(serviceKey, ownerId, condition) {
  const url = getRegisteredTarget(serviceKey)
  if (!url) {
    return Promise.resolve({
      passed: false,
      expectedValue: condition.expectedValue,
      actualObservedValue: null,
      httpStatus: null,
      durationMs: 0,
      failureReason: 'Untrusted verification target',
    })
  }
  if (!process.env.INTERNAL_DEMO_SECRET) {
    return Promise.resolve({
      passed: false,
      expectedValue: condition.expectedValue,
      actualObservedValue: null,
      httpStatus: null,
      durationMs: 0,
      failureReason: 'Internal demo secret is not configured',
    })
  }
  return executeHttpVerification(url, condition.field, condition.expectedValue, {
    headers: {
      'x-putback-internal-secret': process.env.INTERNAL_DEMO_SECRET,
      'x-putback-owner-id': ownerId.toString(),
    },
  })
}

module.exports = {
  validateObservedPayload,
  executeHttpVerification,
  executeRegisteredVerification,
}
