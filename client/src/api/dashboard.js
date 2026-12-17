import api from './client'

export async function getDashboardSummary() {
  const response = await api.get('/dashboard/summary')
  return response.data.data
}

export async function getDashboardTrends() {
  const response = await api.get('/dashboard/trends')
  return response.data.data
}

export async function getRiskDistribution() {
  const response = await api.get('/dashboard/risk-distribution')
  return response.data.data
}

export async function getUpcomingExpiries(limit = 10) {
  const response = await api.get('/dashboard/upcoming-expiries', { params: { limit } })
  return response.data.data
}

export async function getRecentActivity(limit = 20) {
  const response = await api.get('/dashboard/recent-activity', { params: { limit } })
  return response.data.data
}

export async function getServiceBreakdown() {
  const response = await api.get('/dashboard/service-breakdown')
  return response.data.data
}
