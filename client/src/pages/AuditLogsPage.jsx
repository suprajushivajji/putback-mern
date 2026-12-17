import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ClipboardCheck, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listAudit } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import { useToast } from '../components/ToastProvider'
import { StatusBadge } from '../components/ui/StatusBadge'

const actions = [
  'created', 'change_updated', 'status_changed', 'verification_failed', 'verification_succeeded',
  'closed_verified', 'closed_unverified', 'extension_requested', 'extension_approved', 'extension_rejected',
]

export default function AuditLogsPage() {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ action: '', changeId: '' })
  const [applied, setApplied] = useState({ action: '', changeId: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (nextPage = 1) => {
    setLoading(true)
    setError('')
    try {
      const result = await listAudit({ ...applied, page: nextPage, limit: 25 })
      setItems(result.items)
      setMeta(result.meta)
      setPage(nextPage)
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load audit events.'))
    } finally {
      setLoading(false)
    }
  }, [applied])

  useEffect(() => { load(1) }, [load])

  function apply(event) {
    event.preventDefault()
    const changeId = filters.changeId.trim()
    if (changeId && !/^[a-f\d]{24}$/i.test(changeId)) {
      const message = 'Enter a valid 24-character change ID.'
      setError(message)
      toast.error(message)
      return
    }
    setApplied({ ...filters, changeId })
  }

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">Immutable history</span><h1>Audit logs</h1><p>Trace recorded actions, actors, timestamps and associated changes. Historical events cannot be edited or deleted here.</p></div><ClipboardCheck size={19} className="mint-text" /></div>
      <form className="panel" onSubmit={apply}>
        <div className="panel-body">
          <div className="toolbar">
            <label className="form-field"><span className="form-label">Action</span><select className="select" value={filters.action} onChange={(event) => setFilters({ ...filters, action: event.target.value })}><option value="">All actions</option>{actions.map((action) => <option value={action} key={action}>{action.replaceAll('_', ' ')}</option>)}</select></label>
            <label className="toolbar-search"><span className="sr-only">Filter by change ID</span><Search size={14} /><input className="input mono" value={filters.changeId} onChange={(event) => setFilters({ ...filters, changeId: event.target.value })} placeholder="Filter by change ID" /></label>
            <button type="submit" className="button button-secondary">Apply filters</button>
            <button type="button" className="button button-quiet button-small" onClick={() => { setFilters({ action: '', changeId: '' }); setApplied({ action: '', changeId: '' }) }}>Clear</button>
          </div>
          {error && <div className="inline-alert" role="alert">{error}<button className="button button-quiet button-small" type="button" onClick={() => load(page)}>Retry</button></div>}
        </div>
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Change</th><th>Details</th><th>Source</th></tr></thead>
          <tbody>
            {loading ? Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan="6"><div className="skeleton" /></td></tr>) : items.map((item) => (
              <tr key={item._id}>
                <td><span className="table-mono">{formatDate(item.timestamp)}</span></td>
                <td>{item.actor?.fullName || 'Unknown actor'}<span className="table-secondary">{item.actor?.role?.replace('_', ' ')}</span></td>
                <td><StatusBadge status={item.action} /></td>
                <td>{item.changeId ? <Link className="table-link table-primary" to={`/changes/${item.changeId._id}`}>{item.changeId.title}</Link> : '—'}<span className="table-secondary mono">{item.changeId?._id}</span></td>
                <td className="audit-details">{item.details || '—'}</td>
                <td>{item.synthetic ? <span className="synthetic-tag">Synthetic</span> : <span className="status-badge status-active">Application</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>{!loading && !items.length && <div className="empty-state"><ClipboardCheck size={19} /><strong>No audit events found</strong><span>Try a different filter or review a change with recorded activity.</span></div>}</div>
        <footer className="pagination"><span>{meta.total} audit events in your visibility scope</span><div className="pagination-actions"><button type="button" className="icon-button" aria-label="Previous page" disabled={loading || page <= 1} onClick={() => load(page - 1)}><ChevronLeft size={16} /></button><span className="page-number">{meta.page || page} / {Math.max(meta.totalPages, 1)}</span><button type="button" className="icon-button" aria-label="Next page" disabled={loading || page >= meta.totalPages} onClick={() => load(page + 1)}><ChevronRight size={16} /></button></div></footer>
      </form>
    </div>
  )
}
