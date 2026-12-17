import api from './client'

const data = (response) => response.data.data

export async function listChanges(params = {}) {
  const response = await api.get('/changes', { params })
  return { items: data(response), meta: response.data.meta }
}

export async function getChange(id) {
  return data(await api.get(`/changes/${id}`))
}

export async function createChange(payload) {
  return data(await api.post('/changes', payload))
}

export async function updateChange(id, payload) {
  return data(await api.patch(`/changes/${id}`, payload))
}

export async function verifyChange(id) {
  return data(await api.post(`/changes/${id}/verify`))
}

export async function listChangeVerifications(id, params = {}) {
  const response = await api.get(`/changes/${id}/verifications`, { params })
  return { items: data(response), meta: response.data.meta }
}

export async function listVerifications(params = {}) {
  const response = await api.get('/verifications', { params })
  return { items: data(response), meta: response.data.meta }
}

export async function listServices() {
  return data(await api.get('/services'))
}

export async function listDemoStates() {
  return data(await api.get('/demo/services'))
}

export async function updateDemoState(serviceKey, patch) {
  return data(await api.patch(`/demo/services/${serviceKey}`, patch))
}

export async function listExtensions(params = {}) {
  const response = await api.get('/extensions', { params })
  return { items: data(response), meta: response.data.meta }
}

export async function reviewExtension(id, payload) {
  return data(await api.patch(`/extensions/${id}/review`, payload))
}

export async function requestExtension(changeId, payload) {
  return data(await api.post(`/changes/${changeId}/extensions`, payload))
}

export async function forceCloseChange(id, reason) {
  return data(await api.post(`/changes/${id}/force-close`, { reason }))
}

export async function listAudit(params = {}) {
  const response = await api.get('/audit', { params })
  return { items: data(response), meta: response.data.meta }
}

export async function listDashboardData() {
  const [summary, trends, risk, expiries, activity, services] = await Promise.all([
    api.get('/dashboard/summary'),
    api.get('/dashboard/trends'),
    api.get('/dashboard/risk-distribution'),
    api.get('/dashboard/upcoming-expiries'),
    api.get('/dashboard/recent-activity'),
    api.get('/dashboard/service-breakdown'),
  ])
  return {
    summary: data(summary),
    trends: data(trends),
    risk: data(risk),
    expiries: data(expiries),
    activity: data(activity),
    services: data(services),
  }
}

export async function getAIStatus() {
  return data(await api.get('/ai/status'))
}

const aiEndpoints = new Set([
  'risk-analysis',
  'rollback-plan',
  'verification-recommendation',
  'overdue-analysis',
  'change-summary',
])

export async function requestAIAnalysis(endpoint, payload) {
  if (!aiEndpoints.has(endpoint)) throw new Error('Unsupported analysis type.')
  return data(await api.post(`/ai/${endpoint}`, payload))
}
