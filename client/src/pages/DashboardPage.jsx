import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CircleAlert,
  FilePlus2,
  Gauge,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { useDashboardAnalytics } from '../hooks/useDashboardAnalytics'
import api from '../api/client'
import { formatDate, apiError } from '../lib/format'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ToastProvider'
import { RiskBadge, StatusBadge } from '../components/ui/StatusBadge'
import { listExtensions } from '../api/operations'
import AIAnalysisActions from '../components/AIAnalysisActions'

const chartColors = ['#34d6a0', '#f59e0b', '#ef6666', '#60a5fa', '#5eead4']
const axisStyle = { fill: '#81909b', fontSize: 9, fontFamily: 'var(--font-mono)' }
const tooltipStyle = { background: '#111a21', border: '1px solid #33424b', borderRadius: 7, color: '#e8eef2', fontSize: 10 }

function MetricCard({ label, value, note, icon: Icon, tone }) {
  return (
    <article className={`metric-card${tone ? ` tone-${tone}` : ''}`}>
      <div className="metric-card-header"><span>{label}</span><Icon className="metric-card-icon" size={15} /></div>
      <div className="metric-card-value">{value ?? '—'}</div>
      <div className="metric-card-foot">{note}</div>
    </article>
  )
}

function ChartEmpty({ text }) {
  return <div className="empty-state"><Activity size={19} /><strong>No chart data yet</strong><span>{text}</span></div>
}

export default function DashboardPage() {
  const { user } = useAuth()
  const toast = useToast()
  const { summary, trends, riskDistribution, upcomingExpiries, recentActivity, serviceBreakdown, loading, error, reload } = useDashboardAnalytics()
  const [overdue, setOverdue] = useState([])
  const [verificationAttempts, setVerificationAttempts] = useState([])
  const [pendingExtensions, setPendingExtensions] = useState([])
  const [extraLoading, setExtraLoading] = useState(true)
  const [extraError, setExtraError] = useState('')

  const loadExtras = useCallback(async () => {
    setExtraLoading(true)
    setExtraError('')
    try {
      const [overdueResponse, verificationResponse, extensionResponse] = await Promise.all([
        api.get('/changes', { params: { status: 'overdue', limit: 5, sortBy: 'expiresAt', sortOrder: 'asc' } }),
        api.get('/verifications', { params: { limit: 100 } }),
        user?.role === 'team_lead' ? listExtensions({ status: 'pending', limit: 5 }) : Promise.resolve({ items: [] }),
      ])
      setOverdue(overdueResponse.data.data)
      setVerificationAttempts(verificationResponse.data.data)
      setPendingExtensions(extensionResponse.items)
    } catch (requestError) {
      setExtraError(apiError(requestError, 'Unable to load additional dashboard activity.'))
    } finally {
      setExtraLoading(false)
    }
  }, [user?.role])

  useEffect(() => {
    loadExtras()
  }, [loadExtras])

  const trendData = useMemo(() => ['7d', '14d', '30d'].map((period) => ({
    period,
    created: trends?.[period]?.created || 0,
    verified: trends?.[period]?.verified || 0,
    unverified: trends?.[period]?.unverified || 0,
  })), [trends])

  const verificationOutcomes = useMemo(() => {
    const passed = verificationAttempts.filter((item) => item.passed).length
    const failed = verificationAttempts.length - passed
    return [{ name: 'Passed', value: passed }, { name: 'Failed', value: failed }]
  }, [verificationAttempts])

  async function refresh() {
    try {
      await Promise.all([reload(), loadExtras()])
      toast.success('Operational data refreshed.')
    } catch {
      toast.error('Some dashboard data could not be refreshed.')
    }
  }

  const hasTrends = trendData.some((item) => item.created || item.verified || item.unverified)

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Operational overview</span><h1>Change control</h1><p>Temporary changes, accountable owners and evidence-backed reversions in one workspace.</p></div>
        <div className="page-heading-actions">
          <button type="button" className="button button-secondary" onClick={refresh} disabled={loading || extraLoading}><RefreshCw size={14} /> Refresh</button>
          <Link className="button button-primary" to="/changes/new"><FilePlus2 size={14} /> Create change</Link>
        </div>
      </div>

      {(error || extraError) && (
        <div className="inline-alert" role="alert"><CircleAlert size={15} /><span>{error || extraError}</span><button type="button" className="button button-quiet button-small" onClick={refresh}>Retry</button></div>
      )}

      {loading && !summary ? (
        <div className="metric-grid" aria-label="Loading analytics">{Array.from({ length: 6 }, (_, index) => <div className="metric-card" key={index}><div className="skeleton" /><div className="skeleton" style={{ width: '45%', marginTop: 18 }} /></div>)}</div>
      ) : (
        <section className="metric-grid" aria-label="Change metrics">
          <MetricCard label="Total changes" value={summary?.totalChanges ?? 0} note="Records in your visibility scope" icon={Gauge} />
          <MetricCard label="Active changes" value={summary?.activeChanges ?? 0} note="Includes active and overdue" icon={Activity} />
          <MetricCard label="Due within 24h" value={summary?.dueWithin24Hours ?? 0} note="Upcoming expiry deadlines" icon={Clock3} tone={(summary?.dueWithin24Hours || 0) > 0 ? 'warning' : undefined} />
          <MetricCard label="Overdue" value={summary?.overdueChanges ?? 0} note="Expiry is dynamically elapsed" icon={TriangleAlert} tone={(summary?.overdueChanges || 0) > 0 ? 'danger' : undefined} />
          <MetricCard label="Verified closures" value={summary?.verifiedClosures ?? 0} note="Closed with observed evidence" icon={ShieldCheck} tone="success" />
          <MetricCard label="Unverified closures" value={summary?.unverifiedClosures ?? 0} note="Manual closures are not verified" icon={CircleAlert} />
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel">
          <header className="panel-header"><div><h2>Change activity</h2><p>Created and closed changes over rolling windows</p></div><span className="mono subtle">7 / 14 / 30 DAYS</span></header>
          <div className="panel-body">
            {loading ? <div className="loading-block"><div className="skeleton" /><div className="skeleton" /></div> : hasTrends ? (
              <>
                <div className="chart-wrap" role="img" aria-label="Change activity chart for the previous 7, 14 and 30 days">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendData} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="#24313a" strokeDasharray="3 4" vertical={false} />
                      <XAxis dataKey="period" tick={axisStyle} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={axisStyle} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 9, color: '#a2afb9' }} />
                      <Bar dataKey="created" fill="#60a5fa" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="verified" fill="#34d6a0" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="unverified" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-legend"><span><i style={{ background: '#60a5fa' }} /> Created</span><span><i style={{ background: '#34d6a0' }} /> Verified</span><span><i style={{ background: '#f59e0b' }} /> Unverified</span></div>
              </>
            ) : <ChartEmpty text="Change trends will appear after changes are recorded." />}
          </div>
        </section>

        <section className="panel">
          <header className="panel-header"><div><h2>Risk distribution</h2><p>Current change records by risk level</p></div><BarChart3 size={15} className="muted" /></header>
          <div className="panel-body">
            {loading ? <div className="skeleton" /> : riskDistribution.length ? (
              <div className="chart-wrap" role="img" aria-label="Risk distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={riskDistribution} dataKey="count" nameKey="riskLevel" innerRadius={58} outerRadius={83} paddingAngle={3} stroke="none">
                      {riskDistribution.map((item, index) => <Cell key={item.riskLevel} fill={chartColors[index % chartColors.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 9, color: '#a2afb9' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <ChartEmpty text="Risk labels will appear as changes are created." />}
          </div>
        </section>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <header className="panel-header"><div><h2>Changes by service</h2><p>Counts grouped by infrastructure target</p></div><Link className="text-link" to="/changes">View ledger <ArrowRight size={13} /></Link></header>
          <div className="panel-body">
            {loading ? <div className="skeleton" /> : serviceBreakdown.length ? (
              <div className="chart-wrap" role="img" aria-label="Changes by service chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={serviceBreakdown} layout="vertical" margin={{ top: 2, right: 12, left: 18, bottom: 0 }}>
                    <CartesianGrid stroke="#24313a" strokeDasharray="3 4" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={axisStyle} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="serviceKey" width={104} tick={axisStyle} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="total" fill="#34d6a0" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <ChartEmpty text="Service breakdown appears when changes are associated with targets." />}
          </div>
        </section>

        <section className="panel">
          <header className="panel-header"><div><h2>Verification outcomes</h2><p>Latest {verificationAttempts.length} persisted attempts</p></div><Link className="text-link" to="/verifications">Evidence <ArrowRight size={13} /></Link></header>
          <div className="panel-body">
            {extraLoading ? <div className="skeleton" /> : verificationAttempts.length ? (
              <div className="chart-wrap" role="img" aria-label="Outcomes of latest verification attempts">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={verificationOutcomes} dataKey="value" nameKey="name" innerRadius={57} outerRadius={82} paddingAngle={4} stroke="none">
                      {verificationOutcomes.map((item, index) => <Cell key={item.name} fill={index ? '#ef6666' : '#34d6a0'} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 9, color: '#a2afb9' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <ChartEmpty text="Verification outcomes appear after a verification attempt." />}
          </div>
        </section>
      </div>

      <div className="dashboard-lower-grid">
        <section className="panel">
          <header className="panel-header"><div><h2>Upcoming expiries</h2><p>Nearest active deadlines</p></div><CalendarClock size={15} className="muted" /></header>
          <div className="panel-body">
            {loading ? <div className="skeleton" /> : upcomingExpiries.length ? (
              <div className="expiry-list">
                {upcomingExpiries.slice(0, 5).map((change) => (
                  <Link className="expiry-row" to={`/changes/${change._id}`} key={change._id}>
                    <span className="activity-icon"><Clock3 size={14} /></span>
                    <span className="expiry-copy"><strong>{change.title}</strong><small>{change.target} · {formatDate(change.expiresAt)}</small></span>
                    <RiskBadge risk={change.riskLevel} />
                  </Link>
                ))}
              </div>
            ) : <ChartEmpty text="There are no upcoming expiry deadlines in this scope." />}
          </div>
        </section>

        <section className="panel">
          <header className="panel-header"><div><h2>Recent activity</h2><p>Persisted audit events and verification attempts</p></div><Link className="text-link" to="/audit">Audit log <ArrowRight size={13} /></Link></header>
          <div className="panel-body">
            {loading ? <div className="skeleton" /> : recentActivity.length ? (
              <div className="activity-list">
                {recentActivity.slice(0, 5).map((item, index) => {
                  const change = item.changeId && typeof item.changeId === 'object' ? item.changeId : null
                  const actor = item.actor && typeof item.actor === 'object' ? item.actor.fullName : 'System actor'
                  return (
                    <div className="activity-row" key={`${item.type}-${item._id || index}`}>
                      <span className="activity-icon">{item.type === 'verification' ? <ShieldCheck size={14} /> : <CheckCircle2 size={14} />}</span>
                      <span className="activity-copy"><strong>{item.action || (item.passed ? 'Verification passed' : 'Verification failed')}{change?.title ? ` · ${change.title}` : ''}</strong><small>{actor} · {item.synthetic ? 'Synthetic history' : item.type}</small></span>
                      <span className="activity-time">{formatDate(item.timestamp, { dateStyle: 'short', timeStyle: 'short' })}</span>
                    </div>
                  )
                })}
              </div>
            ) : <ChartEmpty text="Activity appears as changes and verification attempts are recorded." />}
          </div>
        </section>

        <section className="panel">
          <header className="panel-header"><div><h2>Overdue changes</h2><p>Expiry passed; closure still required</p></div><span className="status-badge status-overdue"><span className="status-dot" />{summary?.overdueChanges || 0} overdue</span></header>
          <div className="panel-body">
            {extraLoading ? <div className="skeleton" /> : overdue.length ? (
              <div className="expiry-list">
                {overdue.slice(0, 5).map((change) => (
                  <div className="overdue-row-with-ai" key={change._id}>
                    <Link className="expiry-row" to={`/changes/${change._id}`}>
                      <span className="activity-icon"><TriangleAlert size={14} /></span>
                      <span className="expiry-copy"><strong>{change.title}</strong><small>{change.owner?.fullName || 'Owner'} · {change.target}</small></span>
                      <span className="activity-time">{formatDate(change.expiresAt, { dateStyle: 'short' })}</span>
                    </Link>
                    <AIAnalysisActions compact changeId={change._id} analyses={['overdue_analysis']} title={`Impact · ${change.title}`} />
                  </div>
                ))}
              </div>
            ) : <ChartEmpty text="No overdue changes. Keep temporary changes time-bounded." />}
          </div>
        </section>
      </div>

      {user?.role === 'team_lead' && (
        <section className="panel pending-extensions-panel">
          <header className="panel-header"><div><h2>Pending extension requests</h2><p>Lead approval required before an expiry is extended</p></div><Link className="text-link" to="/extensions">Review requests <ArrowRight size={13} /></Link></header>
          <div className="panel-body">
            {extraLoading ? <div className="skeleton" /> : pendingExtensions.length ? pendingExtensions.slice(0, 3).map((extension) => (
              <div className="approval-card" key={extension._id}>
                <div className="approval-card-header"><div><h3>{extension.changeTitle}</h3><p>Requested by {extension.requestedBy?.fullName || 'Engineer'}</p></div><StatusBadge status={extension.status} /></div>
                <div className="approval-card-meta"><span>Proposed expiry · {formatDate(extension.newExpiresAt)}</span></div>
                <p className="approval-card-reason">{extension.reason}</p>
              </div>
            )) : <ChartEmpty text="No extension approvals are waiting for review." />}
          </div>
        </section>
      )}
    </div>
  )
}
