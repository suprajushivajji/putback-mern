import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Clock3,
  FilePenLine,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  forceCloseChange,
  getChange,
  listAudit,
  listChangeVerifications,
  listServices,
  requestExtension,
  updateChange,
  verifyChange,
} from '../api/operations'
import { apiError, formatDate, timeUntil } from '../lib/format'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ToastProvider'
import Modal from '../components/ui/Modal'
import { RiskBadge, StatusBadge } from '../components/ui/StatusBadge'
import AIAnalysisActions from '../components/AIAnalysisActions'

function ActionModal({ kind, change, onClose, onSubmit, saving }) {
  const [minExpiry] = useState(() => new Date(Math.max(Date.now() + 60000, new Date(change.expiresAt).getTime() + 60000)).toISOString().slice(0, 16))
  const [values, setValues] = useState(() => ({
    reason: '',
    notes: '',
    expiresAt: new Date(Math.max(Date.now() + 86400000, new Date(change.expiresAt).getTime() + 86400000)).toISOString().slice(0, 16),
    title: change.title || '',
    description: change.description || '',
    riskLevel: change.riskLevel || 'medium',
    rollbackInstructions: change.rollbackInstructions || '',
  }))

  const titles = {
    extension: 'Request an expiry extension',
    close: 'Manually close this change',
    edit: 'Edit permitted change details',
  }
  const descriptions = {
    extension: 'A team lead will review the requested date and justification.',
    close: 'This will be recorded as closed unverified. It will never count as a verified revert.',
    edit: 'The service, owner, expiry and immutable verification condition cannot be changed here.',
  }

  async function submit(event) {
    event.preventDefault()
    await onSubmit(values)
  }

  return (
    <Modal title={titles[kind]} description={descriptions[kind]} onClose={onClose} wide={kind === 'edit'}>
      <form className="form-grid" onSubmit={submit}>
        {kind === 'extension' && (
          <>
            <div className="form-field full"><label htmlFor="extension-expiry">Requested new expiry</label><input id="extension-expiry" className="input" type="datetime-local" value={values.expiresAt} min={minExpiry} onChange={(event) => setValues({ ...values, expiresAt: event.target.value })} required /><small className="field-help">Current expiry: {formatDate(change.expiresAt)}</small></div>
            <div className="form-field full"><label htmlFor="extension-reason">Justification</label><textarea id="extension-reason" className="textarea" value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} minLength={10} maxLength={500} required placeholder="Explain why this change needs additional time." /><small className="field-help">At least 10 characters · {values.reason.length}/500</small></div>
          </>
        )}
        {kind === 'close' && <div className="form-field full"><label htmlFor="close-reason">Closure reason</label><textarea id="close-reason" className="textarea" value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} minLength={10} maxLength={500} required placeholder="Explain why the lead is closing this without verification." /></div>}
        {kind === 'edit' && (
          <>
            <div className="form-field full"><label htmlFor="edit-title">Title</label><input className="input" id="edit-title" value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} required minLength={3} maxLength={100} /></div>
            <div className="form-field full"><label htmlFor="edit-description">Description</label><textarea className="textarea" id="edit-description" value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} maxLength={500} /></div>
            <div className="form-field"><label htmlFor="edit-risk">Risk</label><select className="select" id="edit-risk" value={values.riskLevel} onChange={(event) => setValues({ ...values, riskLevel: event.target.value })}>{['low', 'medium', 'high', 'critical'].map((risk) => <option key={risk}>{risk}</option>)}</select></div>
            <div className="form-field full"><label htmlFor="edit-reason">Reason / justification</label><textarea id="edit-reason" className="textarea" value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} maxLength={500} /></div>
            <div className="form-field full"><label htmlFor="edit-rollback">Rollback instructions</label><textarea id="edit-rollback" className="textarea" value={values.rollbackInstructions} onChange={(event) => setValues({ ...values, rollbackInstructions: event.target.value })} maxLength={1000} /></div>
          </>
        )}
        <div className="form-actions form-field full"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className={`button ${kind === 'close' ? 'button-danger' : 'button-primary'}`} disabled={saving}>{saving ? <><LoaderCircle size={14} className="spin" /> Saving…</> : kind === 'close' ? 'Close as unverified' : kind === 'extension' ? 'Submit request' : 'Save updates'}</button></div>
      </form>
    </Modal>
  )
}

export default function ChangeDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const [change, setChange] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [audit, setAudit] = useState([])
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [modal, setModal] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [changeValue, verificationPage, auditPage, serviceItems] = await Promise.all([
        getChange(id),
        listChangeVerifications(id, { page: 1, limit: 100 }),
        listAudit({ changeId: id, page: 1, limit: 100 }),
        listServices(),
      ])
      setChange(changeValue)
      setAttempts(verificationPage.items)
      setAudit(auditPage.items)
      setServices(serviceItems)
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load this change.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const service = useMemo(() => services.find((item) => item.key === change?.target), [services, change?.target])
  const closed = ['closed_verified', 'closed_unverified'].includes(change?.status)

  async function runVerification() {
    if (!change || closed) return
    setSaving(true)
    try {
      const result = await verifyChange(change._id)
      if (result.verification.passed) toast.success('Revert condition verified. Evidence is recorded.')
      else toast.info('Verification did not match. The change remains active.')
      await load()
    } catch (requestError) {
      const message = apiError(requestError, 'Verification request failed.')
      toast.error(message)
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  async function submitAction(values) {
    setSaving(true)
    try {
      if (modal === 'extension') {
        const proposedExpiry = new Date(values.expiresAt)
        if (!Number.isFinite(proposedExpiry.getTime()) || proposedExpiry <= new Date(change.expiresAt)) {
          throw new Error('The requested expiry must be later than the current expiry.')
        }
        await requestExtension(change._id, { newExpiresAt: proposedExpiry.toISOString(), reason: values.reason.trim() })
        toast.success('Extension request submitted for lead review.')
      } else if (modal === 'close') {
        await forceCloseChange(change._id, values.reason.trim())
        toast.info('Change manually closed as unverified.')
      } else if (modal === 'edit') {
        await updateChange(change._id, {
          title: values.title.trim(),
          description: values.description.trim(),
          reason: values.reason.trim(),
          riskLevel: values.riskLevel,
          rollbackInstructions: values.rollbackInstructions.trim(),
        })
        toast.success('Change details updated.')
      }
      setModal('')
      await load()
    } catch (requestError) {
      const message = apiError(requestError, 'Unable to save this update.')
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (loading && !change) return <div className="panel panel-body loading-block"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
  if (!change) return <div><Link className="button button-secondary" to="/changes"><ArrowLeft size={14} /> Back to ledger</Link><div className="inline-alert" role="alert" style={{ marginTop: 16 }}>{error || 'Change not found or unavailable in your scope.'}<button type="button" className="button button-quiet button-small" onClick={load}>Retry</button></div></div>

  const canEdit = user?.role === 'team_lead' || String(change.owner?._id || change.owner?.id || change.owner) === String(user?._id || user?.id)
  const latest = attempts[0]
  const extensions = change.extensionRequests || []
  const analysisTypes = [
    'risk_analysis',
    'rollback_plan',
    'verification_recommendation',
    ...(change.expired || change.status === 'overdue' ? ['overdue_analysis'] : []),
    'change_summary',
  ]

  return (
    <div>
      <div className="page-heading">
        <div><Link className="back-link" to="/changes"><ArrowLeft size={13} /> Change ledger</Link><div className="breadcrumb-id">CHANGE / {change._id}</div><div className="detail-hero"><div><h1>{change.title}</h1><div className="detail-meta"><StatusBadge status={change.status} /><RiskBadge risk={change.riskLevel} /><span>{service?.name || change.target}</span><span>{service?.environment || 'environment unavailable'}</span><span>Owner · {change.owner?.fullName || 'You'}</span></div></div></div></div>
        <div className="page-heading-actions">
          {canEdit && !closed && <button className="button button-secondary" type="button" onClick={() => setModal('edit')}><FilePenLine size={14} /> Edit</button>}
          {!closed && <button className="button button-primary" type="button" disabled={saving} onClick={runVerification}>{saving ? <LoaderCircle size={14} className="spin" /> : <ShieldCheck size={14} />} Verify revert</button>}
          {!closed && <button className="button button-secondary" type="button" onClick={() => setModal('extension')}>Request extension</button>}
          {user?.role === 'team_lead' && !closed && <button className="button button-danger" type="button" onClick={() => setModal('close')}>Manual close</button>}
        </div>
      </div>

      {error && <div className="inline-alert" role="alert"><CircleAlert size={14} />{error}<button className="button button-quiet button-small" type="button" onClick={load}>Retry</button></div>}

      <div className="detail-grid">
        <div className="detail-column">
          <section className="panel">
            <header className="panel-header"><div><h2>Change record</h2><p>Context and rollback plan</p></div><span className="table-mono">{change.changeType?.replaceAll('_', ' ')}</span></header>
            <div className="panel-body">
              <p className="detail-copy">{change.description || 'No description was provided.'}</p>
              <div className="subsection"><span className="subsection-label">Reason / justification</span><p className="detail-copy">{change.reason || 'No reason recorded.'}</p></div>
              <div className="subsection"><span className="subsection-label">Rollback instructions</span><p className="detail-copy">{change.rollbackInstructions || 'No rollback instructions recorded.'}</p></div>
              <div className="evidence-grid">
                <div className="evidence-item"><small>Created</small><strong>{formatDate(change.requestedAt)}</strong></div>
                <div className="evidence-item"><small>Expiry</small><strong>{formatDate(change.expiresAt)}</strong></div>
                <div className="evidence-item"><small>Current / temporary value</small><strong>{change.currentValue}</strong></div>
                <div className="evidence-item"><small>Previous value</small><strong>{change.previousValue}</strong></div>
              </div>
              {!closed && <p className={`expiry-countdown${change.expired ? ' text-critical' : ''}`}><Clock3 size={14} />{timeUntil(change.expiresAt)}</p>}
            </div>
          </section>

          <section className="panel" style={{ marginTop: 12 }}>
            <header className="panel-header"><div><h2>Revert condition</h2><p>Immutable expected value checked by the server-controlled verification engine</p></div><ShieldCheck size={15} className="mint-text" /></header>
            <div className="panel-body">
              <div className="condition-row"><span>{change.revertCondition?.field}</span><span>must equal</span><strong>{JSON.stringify(change.revertCondition?.expectedValue)}</strong></div>
              <p className="field-help" style={{ marginTop: 10 }}>Baseline value: <span className="mono">{JSON.stringify(change.revertCondition?.baselineValue)}</span> · Target: <span className="mono">{change.target}</span></p>
              {change.status === 'closed_unverified' && <div className="inline-alert" style={{ marginTop: 13 }}><TriangleAlert size={14} /><span>This change was manually closed. It is not marked as verified.</span></div>}
            </div>
          </section>

          <section className="panel" style={{ marginTop: 12 }}>
            <header className="panel-header"><div><h2>Verification evidence</h2><p>Live checks and clearly labeled synthetic history</p></div><Link className="text-link" to="/verifications">All attempts</Link></header>
            <div className="panel-body">
              {latest ? (
                <>
                  <div className={`inline-alert ${latest.passed ? 'inline-success' : ''}`}><ShieldCheck size={14} /><span>{latest.passed ? 'Latest verification passed.' : 'Latest verification failed.'} {latest.failureReason || ''}</span></div>
                  <div className="evidence-grid" style={{ marginTop: 12 }}>
                    <div className="evidence-item"><small>Expected value</small><strong>{JSON.stringify(latest.expectedValue)}</strong></div>
                    <div className="evidence-item"><small>Observed value</small><strong>{JSON.stringify(latest.actualObservedValue ?? null)}</strong></div>
                    <div className="evidence-item"><small>HTTP response</small><strong>{latest.httpStatus ?? 'No response'}</strong></div>
                    <div className="evidence-item"><small>Execution duration</small><strong>{latest.durationMs} ms</strong></div>
                  </div>
                  <div className="verification-row-meta"><span>{formatDate(latest.timestamp)} · {latest.actor?.fullName || 'Actor'}</span>{latest.synthetic && <span className="synthetic-tag">SYNTHETIC HISTORY</span>}</div>
                </>
              ) : <div className="empty-state"><ShieldCheck size={18} /><strong>No verification attempts</strong><span>Run Verify Revert to record a live server-side check.</span></div>}
              {!!attempts.length && <div className="attempt-list">{attempts.map((attempt) => <div className="attempt-row" key={attempt._id}><span className={`attempt-indicator${attempt.passed ? ' passed' : ''}`} aria-hidden="true">{attempt.passed ? <Check size={11} /> : <TriangleAlert size={11} />}</span><span><strong>{attempt.passed ? 'Passed' : 'Failed'} · {formatDate(attempt.timestamp)}</strong><small>Expected {JSON.stringify(attempt.expectedValue)} · observed {JSON.stringify(attempt.actualObservedValue ?? null)}</small></span><span className="table-mono">{attempt.durationMs}ms</span>{attempt.synthetic && <span className="synthetic-tag">SYNTHETIC</span>}</div>)}</div>}
            </div>
          </section>

          <div style={{ marginTop: 12 }}>
            <AIAnalysisActions
              key={change._id}
              changeId={change._id}
              analyses={analysisTypes}
              title="Contextual recommendations"
            />
          </div>
        </div>

        <div className="detail-column">
          <section className="panel">
            <header className="panel-header"><div><h2>Audit timeline</h2><p>Chronological actor and decision history</p></div></header>
            <div className="panel-body">
              {audit.length ? <div className="timeline">{audit.map((entry) => (
                <div className="timeline-item" key={entry._id}><span className="timeline-dot"><Check size={8} /></span><div className="timeline-content"><strong>{entry.action?.replaceAll('_', ' ')}</strong><p>{entry.details || 'Event recorded.'}</p><small>{entry.actor?.fullName || 'Actor'} · {formatDate(entry.timestamp)}{entry.synthetic ? ' · synthetic record' : ''}</small></div></div>
              ))}</div> : <div className="empty-state"><Clock3 size={18} /><strong>No audit events available</strong><span>New actions are written to the persistent audit log.</span></div>}
            </div>
          </section>

          <section className="panel" style={{ marginTop: 12 }}>
            <header className="panel-header"><div><h2>Extension history</h2><p>Expiry requests and lead decisions</p></div></header>
            <div className="panel-body">
              {extensions.length ? extensions.map((extension) => (
                <article className="approval-card" key={extension._id}>
                  <div className="approval-card-header"><h3>{formatDate(extension.requestedAt)}</h3><StatusBadge status={extension.status} /></div>
                  <div className="approval-card-meta"><span>Requested expiry · {formatDate(extension.newExpiresAt)}</span></div>
                  <p className="approval-card-reason">{extension.reason}</p>
                  {extension.notes && <p className="field-help">Lead note: {extension.notes}</p>}
                </article>
              )) : <div className="empty-state"><Clock3 size={18} /><strong>No extension history</strong><span>Any future request and decision will appear here.</span></div>}
            </div>
          </section>
        </div>
      </div>

      {modal && <ActionModal kind={modal} change={change} saving={saving} onClose={() => setModal('')} onSubmit={submitAction} />}
      {loading && change && <div className="refresh-indicator" role="status"><RefreshCw size={12} />Refreshing record</div>}
    </div>
  )
}
