import { useCallback, useEffect, useState } from 'react'
import {
  getDashboardSummary,
  getDashboardTrends,
  getRiskDistribution,
  getUpcomingExpiries,
  getRecentActivity,
  getServiceBreakdown,
} from '../api/dashboard'

export function useDashboardAnalytics() {
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState(null)
  const [riskDistribution, setRiskDistribution] = useState([])
  const [upcomingExpiries, setUpcomingExpiries] = useState([])
  const [recentActivity, setRecentActivity] = useState([])
  const [serviceBreakdown, setServiceBreakdown] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [summaryValue, trendsValue, riskValue, expiryValue, activityValue, serviceValue] =
        await Promise.all([
          getDashboardSummary(),
          getDashboardTrends(),
          getRiskDistribution(),
          getUpcomingExpiries(),
          getRecentActivity(),
          getServiceBreakdown(),
        ])
      setSummary(summaryValue)
      setTrends(trendsValue)
      setRiskDistribution(riskValue)
      setUpcomingExpiries(expiryValue)
      setRecentActivity(activityValue)
      setServiceBreakdown(serviceValue)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to load analytics')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return {
    summary,
    trends,
    riskDistribution,
    upcomingExpiries,
    recentActivity,
    serviceBreakdown,
    loading,
    error,
    reload,
  }
}
