import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import api from '../api/client'
import { Clock3, ShieldCheck, TriangleAlert, Plus, Search } from 'lucide-react'
import { useDashboardAnalytics } from '../hooks/useDashboardAnalytics'

const statusStyles = {
  pending: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  verified: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  overdue: 'border-red-400/20 bg-red-400/10 text-red-300',
  rolled_back: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  closed: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const {
    summary,
    trends,
    riskDistribution,
    upcomingExpiries,
    recentActivity,
    serviceBreakdown,
    loading: analyticsLoading,
    error: analyticsError,
    reload: reloadAnalytics,
  } = useDashboardAnalytics()
  const [changes, setChanges] = useState([])
  const [extensions, setExtensions] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [selected, setSelected] = useState(null)
  const [demoStates, setDemoStates] = useState([])
  const [form, setForm] = useState({
    title: '',
    description: '',
    changeType: 'debug_logging',
    target: 'api-gateway',
    currentValue: 'debug',
    previousValue: 'info',
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    rollbackInstructions: '',
    revertField: 'debugEnabled',
  })

  async function load(page = 1) {
    try {
      setError('')
      const params = { page, limit: 20, ...(search ? { search } : {}), ...(status ? { status } : {}) }
      const [changeResponse, demoResponse] = await Promise.all([
        api.get('/changes', { params }),
        api.get('/demo/services'),
      ])
      setChanges(changeResponse.data.data)
      setMeta(changeResponse.data.meta)
      setDemoStates(demoResponse.data.data)
      if (user.role === 'team_lead') {
        const extensionResponse = await api.get('/extensions', { params: { status: 'pending' } })
        setExtensions(extensionResponse.data.data)
      }
      await reloadAnalytics()
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to load dashboard')
    }
  }

  useEffect(() => {
    load()
  }, [])

  const counts = useMemo(() => ({
    active: changes.filter((item) => item.status === 'pending').length,
    verified: changes.filter((item) => item.status === 'verified').length,
    overdue: changes.filter((item) => item.expired || item.status === 'overdue').length,
  }), [changes])

  async function createChange(event) {
    event.preventDefault()
    try {
      const baselineState = demoStates.find((state) => state.serviceKey === form.target)
      const replica = form.revertField === 'replicaCount'
      const expectedValue = replica ? (baselineState?.baseline?.replicaCount || 3) : false
      await api.post('/changes', {
        ...form,
        revertCondition: {
          field: form.revertField,
          expectedValue,
          baselineValue: replica
            ? (baselineState?.baseline?.replicaCount || 3)
            : (baselineState?.baseline?.[form.revertField] ?? false),
        },
      })
      setShowCreate(false)
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to create change')
    }
  }

  async function action(actionName, changeId) {
    try {
      if (actionName === 'verify') await api.post(`/changes/${changeId}/verify`)
      if (actionName === 'close') {
        const reason = window.prompt('Reason for closing this change') || 'Closed through dashboard'
        await api.post(`/changes/${changeId}/close`, { reason })
      }
      await load(meta.page)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Action failed')
    }
  }

  async function requestExtension(changeId) {
    const expires = window.prompt('New expiry (ISO 8601)', new Date(Date.now() + 172800000).toISOString())
    if (!expires) return
    const reason = window.prompt('Reason for extension') || 'Operational continuation needed'
    try {
      await api.post(`/changes/${changeId}/extensions`, { newExpiresAt: expires, reason })
      await load(meta.page)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Extension request failed')
    }
  }

  async function decideExtension(extensionId, actionName) {
    try {
      await api.patch(`/extensions/${extensionId}/review`, { action: actionName })
      await load(meta.page)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to update extension')
    }
  }

  async function updateDemo(serviceKey, patch) {
    try {
      await api.patch(`/demo/services/${serviceKey}`, patch)
      await load(meta.page)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to update demo service')
    }
  }

  async function forceClose(changeId) {
    if (!window.confirm('Manual closure will be recorded as unverified. Continue?')) return
    const reason = window.prompt('Closure reason') || ''
    if (reason.trim().length < 10) {
      setError('Closure reason must contain at least 10 characters')
      return
    }
    try {
      await api.post(`/changes/${changeId}/force-close`, { reason })
      await load(meta.page)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to force-close change')
    }
  }

  return (
    <main className="min-h-screen bg-[#101413] text-slate-100">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 md:px-8">
        <div>
          <p className="font-mono text-xs text-emerald-400">PUTBACK</p>
          <p className="mt-1 text-sm text-slate-400">{user.fullName} / {user.role.replace('_', ' ')}</p>
        </div>
        <button onClick={logout} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/5">Sign out</button>
      </header>

      <div className="mx-auto max-w-[1380px] px-5 py-7 md:px-8">
        {error && <div role="alert" className="mb-5 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</div>}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-slate-500">Operations</p>
            <h1 className="mt-2 text-3xl font-semibold">Change control</h1>
          </div>
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2.5 font-semibold text-emerald-950">
            <Plus size={17} /> New change
          </button>
        </div>

        <section className="grid gap-3 sm:grid-cols-3">
          {[
            ['Active', summary?.activeChanges ?? counts.active, Clock3, 'text-sky-300'],
            ['Verified closures', summary?.verifiedClosures ?? 0, ShieldCheck, 'text-emerald-300'],
            ['Overdue', summary?.overdueChanges ?? counts.overdue, TriangleAlert, 'text-red-300'],
          ].map(([label, count, Icon, color]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-[#171d1b] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">{label}</span><Icon size={18} className={color} />
              </div>
              <p className="mt-4 text-3xl font-semibold">{count}</p>
            </div>
          ))}
        </section>

        <section className="mt-6 rounded-xl border border-white/10 bg-[#171d1b] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-xs text-emerald-400">ANALYTICS</p>
              <h2 className="mt-1 font-semibold">MongoDB overview</h2>
            </div>
            <button onClick={reloadAnalytics} className="rounded-lg border border-white/10 px-3 py-2 text-xs">Retry</button>
          </div>
          {analyticsLoading && <p className="mt-4 text-sm text-slate-400">Loading analytics...</p>}
          {analyticsError && <div role="alert" className="mt-4 rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-200">{analyticsError}</div>}
          {!analyticsLoading && !analyticsError && (
            summary ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                {[
                  ['Due 24h', summary.dueWithin24Hours],
                  ['Unverified', summary.unverifiedClosures],
                  ['Extensions', summary.pendingExtensionRequests],
                  ['Success rate', `${summary.verificationSuccessRate}%`],
                  ['Avg closure', `${summary.averageClosureDurationHours}h`],
                  ['Total', summary.totalChanges],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-white/5 p-3">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-2 text-xl font-semibold">{value}</p>
                  </div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm text-slate-500">No analytics available.</p>
          )}
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            <div className="rounded-lg border border-white/5 p-3">
              <p className="text-xs text-slate-500">Trends</p>
              {trends ? <div className="mt-2 space-y-1 text-sm text-slate-300">{['7d','14d','30d'].map((period) => <p key={period}>{period}: {trends[period]?.created || 0} created / {trends[period]?.verified || 0} verified</p>)}</div> : <p className="mt-2 text-sm text-slate-500">No trend data.</p>}
            </div>
            <div className="rounded-lg border border-white/5 p-3">
              <p className="text-xs text-slate-500">Risk distribution</p>
              {riskDistribution.length ? <div className="mt-2 flex flex-wrap gap-2">{riskDistribution.map((item) => <span key={item.riskLevel} className="rounded border border-white/10 px-2 py-1 text-xs">{item.riskLevel}: {item.count}</span>)}</div> : <p className="mt-2 text-sm text-slate-500">No risk data.</p>}
            </div>
            <div className="rounded-lg border border-white/5 p-3">
              <p className="text-xs text-slate-500">Upcoming expiries</p>
              {upcomingExpiries.length ? <div className="mt-2 space-y-1">{upcomingExpiries.slice(0,5).map((change) => <p key={change._id} className="font-mono text-xs text-slate-300">{change.target} - {new Date(change.expiresAt).toLocaleString()}</p>)}</div> : <p className="mt-2 text-sm text-slate-500">No upcoming expiries.</p>}
            </div>
          </div>
          {recentActivity.length > 0 && (
            <div className="mt-4 rounded-lg border border-white/5 p-3">
              <p className="text-xs text-slate-500">Recent activity</p>
              <div className="mt-2 space-y-1">{recentActivity.slice(0,6).map((item,index) => <p key={`${item.type}-${index}`} className="text-xs text-slate-400"><span className="font-mono text-emerald-300">{item.type}</span> - {item.action || item.failureReason || 'verification attempt'} - {new Date(item.timestamp).toLocaleString()}</p>)}</div>
            </div>
          )}
          {serviceBreakdown.length > 0 && (
            <div className="mt-4 rounded-lg border border-white/5 p-3">
              <p className="text-xs text-slate-500">Changes by service</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {serviceBreakdown.map((service) => (
                  <div key={service.serviceKey} className="rounded border border-white/5 px-3 py-2">
                    <p className="font-mono text-xs text-slate-300">{service.serviceKey}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {service.total} total · {service.active} active · {service.verified} verified
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="mt-6 rounded-xl border border-white/10 bg-[#171d1b] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-xs text-emerald-400">ISOLATED DEMO LAB</p>
              <h2 className="mt-1 font-semibold">Infrastructure state</h2>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {demoStates.map((state) => (
              <div key={state.serviceKey} className="rounded-lg border border-white/5 p-3">
                <p className="font-mono text-xs text-slate-300">{state.serviceKey}</p>
                <div className="mt-3 space-y-2 text-xs">
                  <label className="flex items-center justify-between text-slate-400">
                    Debug
                    <input type="checkbox" checked={state.debugEnabled} onChange={(event) => updateDemo(state.serviceKey, { debugEnabled: event.target.checked })} />
                  </label>
                  <label className="flex items-center justify-between text-slate-400">
                    Maintenance
                    <input type="checkbox" checked={state.maintenanceEnabled} onChange={(event) => updateDemo(state.serviceKey, { maintenanceEnabled: event.target.checked })} />
                  </label>
                  <label className="flex items-center justify-between text-slate-400">
                    Feature flag
                    <input type="checkbox" checked={state.featureFlagEnabled} onChange={(event) => updateDemo(state.serviceKey, { featureFlagEnabled: event.target.checked })} />
                  </label>
                  <label className="flex items-center justify-between text-slate-400">
                    Replicas
                    <input type="number" min="0" max="100" value={state.replicaCount} onChange={(event) => updateDemo(state.serviceKey, { replicaCount: Number(event.target.value) })} className="w-16 rounded border border-white/10 bg-black/20 px-2 py-1 text-right" />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-xl border border-white/10 bg-[#171d1b]">
          <div className="flex flex-wrap gap-3 border-b border-white/10 p-4">
            <label className="relative min-w-64 flex-1">
              <Search size={16} className="absolute left-3 top-3 text-slate-500" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && load(1)} placeholder="Search title, description or target" className="w-full rounded-lg border border-white/10 bg-black/20 py-2.5 pl-9 pr-3 text-sm" />
            </label>
            <select value={status} onChange={(event) => { setStatus(event.target.value); }} className="rounded-lg border border-white/10 bg-[#171d1b] px-3 text-sm">
              <option value="">All statuses</option>
              {['pending', 'verified', 'overdue', 'rolled_back', 'closed'].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <button onClick={() => load(1)} className="rounded-lg border border-white/10 px-4 text-sm">Apply</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr><th className="px-4 py-3">Change</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody>
                {changes.map((change) => (
                  <tr key={change._id || change.id} className="border-t border-white/5">
                    <td className="px-4 py-4"><button onClick={() => setSelected(change)} className="font-medium hover:text-emerald-300">{change.title}</button><p className="mt-1 text-xs text-slate-500">{change.owner?.fullName}</p></td>
                    <td className="px-4 py-4 font-mono text-xs text-slate-300">{change.target}</td>
                    <td className="px-4 py-4"><span className={`rounded-full border px-2 py-1 text-xs ${statusStyles[change.status]}`}>{change.status}</span></td>
                    <td className="px-4 py-4 font-mono text-xs text-slate-400">{new Date(change.expiresAt).toLocaleString()}</td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        {change.status !== 'closed' && <button onClick={() => action('verify', change._id || change.id)} className="rounded-md border border-white/10 px-2 py-1 text-xs hover:bg-white/5">Verify</button>}
                        {change.status !== 'closed' && <button onClick={() => requestExtension(change._id || change.id)} className="rounded-md border border-white/10 px-2 py-1 text-xs hover:bg-white/5">Extend</button>}
                        {user.role === 'team_lead' && !['closed_verified', 'closed_unverified'].includes(change.status) && (
                          <button onClick={() => forceClose(change._id || change.id)} className="rounded-md border border-red-400/20 px-2 py-1 text-xs text-red-300">Force close</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {changes.length === 0 && <p className="px-4 py-10 text-center text-sm text-slate-500">No changes found.</p>}
          </div>
          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-slate-500">
            <span>{meta.total} changes</span><div className="flex gap-2"><button disabled={meta.page <= 1} onClick={() => load(meta.page - 1)} className="rounded border border-white/10 px-2 py-1 disabled:opacity-40">Prev</button><span className="px-2 py-1">{meta.page}/{meta.totalPages}</span><button disabled={meta.page >= meta.totalPages} onClick={() => load(meta.page + 1)} className="rounded border border-white/10 px-2 py-1 disabled:opacity-40">Next</button></div>
          </div>
        </section>

        {user.role === 'team_lead' && extensions.length > 0 && (
          <section className="mt-6 rounded-xl border border-white/10 bg-[#171d1b] p-4">
            <h2 className="font-semibold">Pending extensions</h2>
            <div className="mt-3 space-y-2">
              {extensions.map((item) => (
                <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/5 px-3 py-3">
                  <div><p className="text-sm">{item.changeTitle}</p><p className="mt-1 text-xs text-slate-500">{item.reason}</p></div>
                  <div className="flex gap-2"><button onClick={() => decideExtension(item._id, 'approve')} className="rounded-md bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-emerald-950">Approve</button><button onClick={() => decideExtension(item._id, 'reject')} className="rounded-md border border-white/10 px-3 py-1.5 text-xs">Reject</button></div>
                </div>
              ))}
            </div>
          </section>
        )}

        {selected && (
          <section className="mt-6 rounded-xl border border-white/10 bg-[#171d1b] p-5">
            <div className="flex items-start justify-between"><div><p className="font-mono text-xs text-emerald-400">CHANGE DETAIL</p><h2 className="mt-2 text-xl font-semibold">{selected.title}</h2></div><button onClick={() => setSelected(null)} className="text-sm text-slate-400">Close</button></div>
            <p className="mt-3 text-sm text-slate-400">{selected.description || 'No description.'}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">{[['Current', selected.currentValue], ['Previous', selected.previousValue], ['Target', selected.target]].map(([label, value]) => <div key={label} className="rounded-lg border border-white/5 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-mono text-sm">{value}</p></div>)}</div>
            {selected.auditLog?.length > 0 && <div className="mt-5"><p className="mb-2 text-xs uppercase text-slate-500">Audit history</p>{selected.auditLog.slice().reverse().map((item, index) => <div key={index} className="border-t border-white/5 py-2 text-xs text-slate-400"><span className="font-mono text-emerald-300">{item.action}</span> - {item.details}</div>)}</div>}
          </section>
        )}

        {showCreate && (
          <div className="fixed inset-0 z-20 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true">
            <form onSubmit={createChange} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-white/10 bg-[#171d1b] p-6">
              <div className="flex justify-between"><h2 className="text-xl font-semibold">Create change</h2><button type="button" onClick={() => setShowCreate(false)} className="text-slate-400">Close</button></div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2 text-sm">Title<input required className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
                <label className="sm:col-span-2 text-sm">Description<textarea className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
                <label className="text-sm">Change type<select className="mt-2 w-full rounded-lg border border-white/10 bg-[#171d1b] px-3 py-2.5" value={form.changeType} onChange={(event) => setForm({ ...form, changeType: event.target.value })}>{['debug_logging','maintenance_mode','feature_flag','server_replicas','other'].map((value) => <option key={value}>{value}</option>)}</select></label>
                <label className="text-sm">Target<select className="mt-2 w-full rounded-lg border border-white/10 bg-[#171d1b] px-3 py-2.5" value={form.target} onChange={(event) => setForm({ ...form, target: event.target.value })}>{demoStates.map((state) => <option key={state.serviceKey} value={state.serviceKey}>{state.serviceKey}</option>)}</select></label>
                <label className="text-sm">Revert condition<select className="mt-2 w-full rounded-lg border border-white/10 bg-[#171d1b] px-3 py-2.5" value={form.revertField} onChange={(event) => setForm({ ...form, revertField: event.target.value })}><option value="debugEnabled">debugEnabled = false</option><option value="maintenanceEnabled">maintenanceEnabled = false</option><option value="featureFlagEnabled">featureFlagEnabled = false</option><option value="replicaCount">replicaCount = baseline</option></select></label>
                <label className="text-sm">Current value<input required className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.currentValue} onChange={(event) => setForm({ ...form, currentValue: event.target.value })} /></label>
                <label className="text-sm">Previous value<input required className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.previousValue} onChange={(event) => setForm({ ...form, previousValue: event.target.value })} /></label>
                <label className="sm:col-span-2 text-sm">Expires<input type="datetime-local" className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.expiresAt.slice(0,16)} onChange={(event) => setForm({ ...form, expiresAt: new Date(event.target.value).toISOString() })} /></label>
                <label className="sm:col-span-2 text-sm">Rollback instructions<textarea className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" value={form.rollbackInstructions} onChange={(event) => setForm({ ...form, rollbackInstructions: event.target.value })} /></label>
              </div>
              <button className="mt-5 w-full rounded-lg bg-emerald-400 px-4 py-2.5 font-semibold text-emerald-950">Create change</button>
            </form>
          </div>
        )}
      </div>
    </main>
  )
}
