import { useEffect, useState } from 'react'
import { Activity, BrainCircuit, RefreshCw, Sparkles } from 'lucide-react'
import { getAIStatus, listChanges } from '../api/operations'
import AIAnalysisActions from '../components/AIAnalysisActions'
import { apiError, formatDate } from '../lib/format'

export default function IntelligencePage() {
  const [status, setStatus] = useState(null)
  const [changes, setChanges] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    const [statusResult, changesResult] = await Promise.allSettled([
      getAIStatus(),
      listChanges({ limit: 100, sortBy: 'requestedAt', sortOrder: 'desc' }),
    ])
    if (statusResult.status === 'fulfilled') setStatus(statusResult.value)
    else setError(apiError(statusResult.reason, 'AI availability could not be loaded.'))
    if (changesResult.status === 'fulfilled') {
      setChanges(changesResult.value.items)
      setSelectedId((current) => current || changesResult.value.items[0]?._id || '')
    } else {
      setError((current) => current || apiError(changesResult.reason, 'Changes could not be loaded.'))
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const selected = changes.find((change) => change._id === selectedId)
  const analysisTypes = [
    'risk_analysis',
    'rollback_plan',
    'verification_recommendation',
    ...(selected?.expired || selected?.status === 'overdue' ? ['overdue_analysis'] : []),
    'change_summary',
  ]

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Assistive layer · optional</span><h1>PutBack Intelligence</h1><p>Request a structured recommendation when you need one. AI never controls infrastructure or decides whether a revert is verified.</p></div>
        <Sparkles size={19} className="muted" />
      </div>

      {error && <div className="inline-alert" role="alert">{error}<button type="button" className="button button-quiet button-small" onClick={load}>Retry</button></div>}

      <section className="panel ai-status-panel">
        <header className="panel-header"><div><h2><BrainCircuit size={16} /> Provider status</h2><p>Status checks configuration only; it does not call OpenRouter.</p></div><button type="button" className="button button-secondary button-small" onClick={load} disabled={loading}><RefreshCw size={13} /> Refresh</button></header>
        <div className="panel-body ai-status-grid">
          <div className="ai-status-item"><span>Provider</span><strong>OpenRouter · {status?.model || 'not enabled'}</strong></div>
          <div className="ai-status-item"><span>Availability</span><strong className={status?.available ? 'mint-text' : ''}>{loading ? 'Checking…' : status?.available ? 'Available' : status?.reason === 'missing_api_key' ? 'Fallback only' : 'Unavailable'}</strong></div>
          <div className="ai-status-item"><span>Your daily requests</span><strong>{status ? `${status.userRequestsUsed} / ${status.userDailyLimit}` : '—'}</strong></div>
          <div className="ai-status-item"><span>Application daily requests</span><strong>{status ? `${status.globalRequestsUsed} / ${status.globalDailyLimit}` : '—'}</strong></div>
        </div>
        <p className="ai-status-footnote">Rule-based recommendations remain available when OpenRouter is missing, limited or unavailable. No API credentials are returned to this page.</p>
      </section>

      <section className="panel ai-workbench">
        <header className="panel-header"><div><h2><Activity size={16} /> Analyze a change</h2><p>Choose a record, then explicitly request one of the advisory analyses.</p></div></header>
        <div className="panel-body">
          {loading && !changes.length ? <div className="loading-block"><div className="skeleton" /></div> : changes.length ? (
            <>
              <div className="form-field ai-change-picker">
                <label htmlFor="ai-change">Change record</label>
                <select id="ai-change" className="select" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                  {changes.map((change) => <option value={change._id} key={change._id}>{change.title} · {change.target} · {change.status}</option>)}
                </select>
                {selected && <small className="field-help">Expires {formatDate(selected.expiresAt)} · {selected.owner?.fullName || 'Owner'} · {selected.riskLevel || 'medium'} risk</small>}
              </div>
              {selected && (
                <AIAnalysisActions
                  key={selected._id}
                  changeId={selected._id}
                  analyses={analysisTypes}
                  title="Request an analysis"
                />
              )}
            </>
          ) : <div className="empty-state"><BrainCircuit size={20} /><strong>No change records available</strong><span>Create a change first to request contextual recommendations.</span></div>}
        </div>
      </section>
    </div>
  )
}
