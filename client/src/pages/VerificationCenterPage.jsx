import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Clock3, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listServices, listVerifications } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import Modal from '../components/ui/Modal'
import { StatusBadge } from '../components/ui/StatusBadge'

export default function VerificationCenterPage() {
  const [records, setRecords] = useState([])
  const [services, setServices] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [passed, setPassed] = useState('')
  const [serviceKey, setServiceKey] = useState('')
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (nextPage = 1) => {
    setLoading(true)
    setError('')
    try {
      const params = { page: nextPage, limit: 20 }
      if (passed) params.passed = passed
      if (serviceKey) params.target = serviceKey
      const verificationPage = await listVerifications(params)
      setRecords(verificationPage.items)
      setMeta(verificationPage.meta)
      setPage(nextPage)
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load verification history.'))
    } finally {
      setLoading(false)
    }
  }, [passed, serviceKey])

  useEffect(() => { load(1) }, [load])
  useEffect(() => {
    listServices().then(setServices).catch((requestError) => setError(apiError(requestError, 'Unable to load services.')))
  }, [])

  const filtered = records
  const passedOnPage = records.filter((record) => record.passed).length
  const failedOnPage = records.length - passedOnPage

  async function applyResultFilter(value) {
    setPassed(value)
    setPage(1)
  }

  async function nextPage(next) {
    await load(next)
  }

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Observed system state</span><h1>Verification center</h1><p>Every attempt is an actual persisted verification or is clearly identified as synthetic seed history.</p></div>
        <Link className="button button-secondary" to="/changes">View changes</Link>
      </div>
      <div className="metric-grid verification-metrics">
        <div className="metric-card"><div className="metric-card-header"><span>Matching attempts</span><Clock3 size={15} /></div><div className="metric-card-value">{meta.total}</div><div className="metric-card-foot">Across your accessible scope</div></div>
        <div className="metric-card tone-success"><div className="metric-card-header"><span>Passed on this page</span><CheckCircle2 size={15} /></div><div className="metric-card-value">{passedOnPage}</div><div className="metric-card-foot">Actual recorded result</div></div>
        <div className="metric-card tone-danger"><div className="metric-card-header"><span>Failed on this page</span><CircleAlert size={15} /></div><div className="metric-card-value">{failedOnPage}</div><div className="metric-card-foot">Failed checks do not close a change</div></div>
      </div>

      <section className="panel" style={{ marginTop: 13 }}>
        <header className="panel-header"><div><h2>Verification history</h2><p>Expected values, actual observations and request outcomes</p></div><ShieldCheck size={16} className="mint-text" /></header>
        <div className="panel-body"><div className="toolbar">
          <label className="form-field"><span className="form-label">Result</span><select className="select" value={passed} onChange={(event) => applyResultFilter(event.target.value)}><option value="">All results</option><option value="true">Passed</option><option value="false">Failed</option></select></label>
          <label className="form-field"><span className="form-label">Service on this page</span><select className="select" value={serviceKey} onChange={(event) => setServiceKey(event.target.value)}><option value="">All services</option>{services.map((service) => <option value={service.key} key={service.key}>{service.name}</option>)}</select></label>
          <span className="field-help">Service filtering applies to the current API page. Use change detail for complete per-change history.</span>
        </div>{error && <div className="inline-alert" role="alert">{error}<button className="button button-quiet button-small" type="button" onClick={() => load(page)}>Retry</button></div>}</div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Result / timestamp</th><th>Change / service</th><th>Expected</th><th>Observed</th><th>HTTP</th><th>Duration</th><th>Source</th><th>Evidence</th></tr></thead>
            <tbody>
              {loading ? Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan="8"><div className="skeleton" /></td></tr>) : filtered.map((record) => (
                <tr key={record._id}>
                  <td><StatusBadge status={record.passed ? 'success' : 'failed'} /><span className="table-secondary">{formatDate(record.timestamp)}</span></td>
                  <td>{record.changeId ? <Link className="table-primary table-link" to={`/changes/${record.changeId._id}`} onClick={(event) => event.stopPropagation()}>{record.changeId.title}</Link> : <span className="table-primary">Change unavailable</span>}<span className="table-secondary mono">{record.changeId?.target || '—'}</span></td>
                  <td><span className="table-mono">{JSON.stringify(record.expectedValue)}</span></td>
                  <td><span className="table-mono">{JSON.stringify(record.actualObservedValue ?? null)}</span></td>
                  <td><span className="table-mono">{record.httpStatus ?? '—'}</span></td>
                  <td><span className="table-mono">{record.durationMs} ms</span></td>
                  <td>{record.synthetic ? <span className="synthetic-tag">Synthetic</span> : <span className="status-badge status-active">Live HTTP</span>}</td>
                  <td><button type="button" className="button button-secondary button-small" onClick={() => setSelected(record)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !filtered.length && <div className="empty-state"><ShieldCheck size={18} /><strong>No matching verification attempts</strong><span>Try another result or service filter, or run a check from a change detail page.</span></div>}
        </div>
        <footer className="pagination"><span>{meta.total} attempts · synthetic history is labeled and not live evidence</span><div className="pagination-actions"><button type="button" className="icon-button" disabled={loading || page <= 1} aria-label="Previous page" onClick={() => nextPage(page - 1)}><ChevronLeft size={16} /></button><span className="page-number">{meta.page || page} / {Math.max(meta.totalPages, 1)}</span><button type="button" className="icon-button" disabled={loading || page >= meta.totalPages} aria-label="Next page" onClick={() => nextPage(page + 1)}><ChevronRight size={16} /></button></div></footer>
      </section>

      {selected && <Modal title="Verification attempt detail" description="Persisted values from this execution." onClose={() => setSelected(null)}><div className="evidence-grid"><div className="evidence-item"><small>Result</small><strong>{selected.passed ? 'PASS' : 'FAIL'}</strong></div><div className="evidence-item"><small>Timestamp</small><strong>{formatDate(selected.timestamp)}</strong></div><div className="evidence-item"><small>Expected value</small><strong>{JSON.stringify(selected.expectedValue)}</strong></div><div className="evidence-item"><small>Observed value</small><strong>{JSON.stringify(selected.actualObservedValue ?? null)}</strong></div><div className="evidence-item"><small>HTTP status</small><strong>{selected.httpStatus ?? 'No response'}</strong></div><div className="evidence-item"><small>Duration</small><strong>{selected.durationMs} ms</strong></div></div><p className="detail-copy" style={{ marginTop: 13 }}>Failure reason: {selected.failureReason || 'None'}</p><p className="field-help">{selected.synthetic ? 'Synthetic historical evidence — not a live HTTP verification.' : `Live HTTP verification by ${selected.actor?.fullName || 'actor'}.`}</p></Modal>}
    </div>
  )
}
