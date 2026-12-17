import { useCallback, useEffect, useState } from 'react'
import { Check, CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listExtensions, reviewExtension } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import { useToast } from '../components/ToastProvider'
import Modal from '../components/ui/Modal'
import { StatusBadge } from '../components/ui/StatusBadge'

const tabs = ['pending', 'approved', 'rejected']

export default function ExtensionApprovalsPage() {
  const toast = useToast()
  const [status, setStatus] = useState('pending')
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [decision, setDecision] = useState('approve')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async (nextPage = 1, nextStatus = status) => {
    setLoading(true)
    setError('')
    try {
      const result = await listExtensions({ page: nextPage, limit: 20, status: nextStatus })
      setItems(result.items)
      setMeta(result.meta)
      setPage(nextPage)
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load extension requests.'))
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { load(1) }, [load])

  function chooseStatus(nextStatus) {
    setStatus(nextStatus)
    setPage(1)
  }

  async function submitReview(event) {
    event.preventDefault()
    if (!selected) return
    setSaving(true)
    try {
      await reviewExtension(selected._id, { action: decision, notes: notes.trim() })
      toast.success(`Extension request ${decision === 'approve' ? 'approved' : 'rejected'}.`)
      setSelected(null)
      setNotes('')
      await load(page)
    } catch (requestError) {
      const message = apiError(requestError, 'Unable to record the lead decision.')
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">Lead review workspace</span><h1>Extension approvals</h1><p>Review requested expiry changes, their justification and the current change context before deciding.</p></div><StatusBadge status="pending" /></div>
      <div className="tabs" role="tablist" aria-label="Extension request status">
        {tabs.map((tab) => <button type="button" role="tab" aria-selected={status === tab} className={`tab${status === tab ? ' active' : ''}`} key={tab} onClick={() => chooseStatus(tab)}>{tab}<span>{status === tab ? meta.total : ''}</span></button>)}
      </div>
      {error && <div className="inline-alert" role="alert">{error}<button type="button" className="button button-quiet button-small" onClick={() => load(page)}>Retry</button></div>}
      <section className="panel">
        <header className="panel-header"><div><h2>{status[0].toUpperCase() + status.slice(1)} requests</h2><p>{status === 'pending' ? 'A decision updates the expiry only when approved.' : 'Historical decisions remain visible and auditable.'}</p></div><span className="table-mono">{meta.total} TOTAL</span></header>
        <div className="panel-body">
          {loading ? <div className="loading-block"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div> : items.length ? items.map((item) => (
            <article className="approval-card" key={item._id}>
              <div className="approval-card-header">
                <div><h3>{item.changeTitle}</h3><p>Change ID <span className="mono">{String(item.changeId).slice(-10)}</span></p></div>
                <StatusBadge status={item.status} />
              </div>
              <div className="approval-card-meta">
                <span>Current expiry is updated only on approval</span>
                <span>Requested · {formatDate(item.requestedAt)}</span>
                <span>Proposed · {formatDate(item.newExpiresAt)}</span>
              </div>
              <p className="approval-card-reason">{item.reason}</p>
              {item.notes && <p className="field-help">Review note: {item.notes}</p>}
              <div className="approval-actions">
                <Link className="button button-quiet button-small" to={`/changes/${item.changeId}`}>View change context</Link>
                {item.status === 'pending' && <div className="page-heading-actions"><button type="button" className="button button-secondary button-small" onClick={() => { setSelected(item); setDecision('reject') }}><X size={13} /> Reject</button><button type="button" className="button button-primary button-small" onClick={() => { setSelected(item); setDecision('approve') }}><Check size={13} /> Approve</button></div>}
              </div>
            </article>
          )) : <div className="empty-state"><CheckCircle2 size={20} /><strong>No {status} extension requests</strong><span>Requests and decisions are stored with their associated change audit history.</span></div>}
        </div>
        <footer className="pagination"><span>{meta.total} requests</span><div className="pagination-actions"><button type="button" className="icon-button" disabled={loading || page <= 1} aria-label="Previous page" onClick={() => load(page - 1)}><ChevronLeft size={16} /></button><span className="page-number">{meta.page || page} / {Math.max(meta.totalPages, 1)}</span><button type="button" className="icon-button" disabled={loading || page >= meta.totalPages} aria-label="Next page" onClick={() => load(page + 1)}><ChevronRight size={16} /></button></div></footer>
      </section>

      {selected && <Modal title={decision === 'approve' ? 'Approve expiry extension?' : 'Reject expiry extension?'} description={decision === 'approve' ? 'Approval applies the requested expiry date to the change.' : 'Rejection preserves the current expiry date.'} onClose={() => setSelected(null)}>
        <div className="approval-card"><strong>{selected.changeTitle}</strong><p className="field-help">Requested expiry · {formatDate(selected.newExpiresAt)}</p><p className="approval-card-reason">{selected.reason}</p></div>
        <form onSubmit={submitReview} style={{ marginTop: 13 }}>
          <div className="form-field"><label htmlFor="review-notes">Review note <span>optional</span></label><textarea className="textarea" id="review-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} placeholder="Record the reason for this decision." /></div>
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setSelected(null)}>Cancel</button><button type="submit" className={`button ${decision === 'approve' ? 'button-primary' : 'button-danger'}`} disabled={saving}>{saving ? <LoaderCircle size={14} className="spin" /> : decision === 'approve' ? 'Approve request' : 'Reject request'}</button></div>
        </form>
      </Modal>}
    </div>
  )
}
