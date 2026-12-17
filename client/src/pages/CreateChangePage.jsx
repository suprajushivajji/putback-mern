import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, ServerCog, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { createChange, listDemoStates, listServices } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import { useToast } from '../components/ToastProvider'
import { useAuth } from '../auth/AuthContext'
import AIAnalysisActions from '../components/AIAnalysisActions'

const fieldLabels = {
  debugEnabled: 'Debug logging',
  maintenanceEnabled: 'Maintenance mode',
  featureFlagEnabled: 'Feature flag',
  replicaCount: 'Replica count',
}
const changeTypes = {
  debugEnabled: 'debug_logging',
  maintenanceEnabled: 'maintenance_mode',
  featureFlagEnabled: 'feature_flag',
  replicaCount: 'server_replicas',
}

function stateLabel(value, field) {
  if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled'
  return String(value ?? (field === 'replicaCount' ? 3 : false))
}

export default function CreateChangePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const [services, setServices] = useState([])
  const [demoStates, setDemoStates] = useState([])
  const [loadingServices, setLoadingServices] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState(() => ({
    title: '',
    description: '',
    reason: '',
    target: '',
    field: 'debugEnabled',
    currentValue: '',
    previousValue: '',
    riskLevel: 'medium',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    rollbackInstructions: '',
  }))

  useEffect(() => {
    let active = true
    Promise.all([listServices(), listDemoStates()])
      .then(([serviceItems, stateItems]) => {
        if (!active) return
        setServices(serviceItems)
        setDemoStates(stateItems)
        const firstService = serviceItems[0]
        const firstState = stateItems.find((item) => item.serviceKey === firstService?.key)
        const selectedField = firstService?.supportedVerificationTypes?.[0] || 'debugEnabled'
        setForm((current) => ({
          ...current,
          target: firstService?.key || '',
          field: selectedField,
          currentValue: stateLabel(firstState?.[selectedField], selectedField),
          previousValue: stateLabel(firstState?.baseline?.[selectedField], selectedField),
        }))
      })
      .catch((requestError) => setError(apiError(requestError, 'Unable to load service configuration.')))
      .finally(() => setLoadingServices(false))
    return () => { active = false }
  }, [])

  const selectedService = services.find((service) => service.key === form.target)
  const selectedState = demoStates.find((state) => state.serviceKey === form.target)
  const supportedFields = selectedService?.supportedVerificationTypes || []
  const expectedValue = form.field === 'replicaCount'
    ? (selectedState?.baseline?.replicaCount ?? 3)
    : (selectedState?.baseline?.[form.field] ?? false)
  const [expiryMin] = useState(() => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16))
  const parsedExpiry = new Date(form.expiresAt)
  const aiDraft = {
    title: form.title,
    description: form.description,
    reason: form.reason,
    changeType: changeTypes[form.field],
    target: form.target,
    riskLevel: form.riskLevel,
    status: 'draft',
    expiresAt: Number.isNaN(parsedExpiry.getTime()) ? '' : parsedExpiry.toISOString(),
    rollbackInstructions: form.rollbackInstructions,
    currentValue: form.currentValue,
    previousValue: form.previousValue,
    revertCondition: { field: form.field, expectedValue },
  }

  function updateField(event) {
    const { name, value } = event.target
    if (name === 'target') {
      const service = services.find((item) => item.key === value)
      const state = demoStates.find((item) => item.serviceKey === value)
      const nextField = service?.supportedVerificationTypes?.includes(form.field)
        ? form.field
        : service?.supportedVerificationTypes?.[0] || 'debugEnabled'
      setForm((current) => ({
        ...current,
        target: value,
        field: nextField,
        currentValue: stateLabel(state?.[nextField], nextField),
        previousValue: stateLabel(state?.baseline?.[nextField], nextField),
      }))
      return
    }
    if (name === 'field') {
      setForm((current) => ({
        ...current,
        field: value,
        changeType: changeTypes[value],
        currentValue: stateLabel(selectedState?.[value], value),
        previousValue: stateLabel(selectedState?.baseline?.[value], value),
      }))
      return
    }
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!selectedService || !supportedFields.includes(form.field)) {
      setError('Choose a supported verification condition for this service.')
      return
    }
    const expiresAt = new Date(form.expiresAt)
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) {
      setError('Choose an expiry in the future.')
      return
    }
    setSubmitting(true)
    try {
      const change = await createChange({
        title: form.title.trim(),
        description: form.description.trim(),
        reason: form.reason.trim(),
        riskLevel: form.riskLevel,
        changeType: changeTypes[form.field],
        target: form.target,
        currentValue: form.currentValue.trim(),
        previousValue: form.previousValue.trim(),
        expiresAt: expiresAt.toISOString(),
        rollbackInstructions: form.rollbackInstructions.trim(),
        revertCondition: {
          field: form.field,
          expectedValue,
          baselineValue: expectedValue,
        },
      })
      toast.success('Change recorded. Its expiry and rollback condition are now tracked.')
      navigate(`/changes/${change._id}`)
    } catch (requestError) {
      const message = apiError(requestError, 'Unable to create the change.')
      setError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">New operational record</span><h1>Create a temporary change</h1><p>Document the reason, expiry and immutable baseline condition before verifying the revert.</p></div>
        <Link className="button button-secondary" to="/changes"><ArrowLeft size={14} /> Cancel</Link>
      </div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {loadingServices ? <div className="panel panel-body loading-block"><div className="skeleton" /><div className="skeleton" /></div> : !services.length ? (
        <div className="panel empty-state"><ServerCog size={20} /><strong>No active infrastructure services</strong><span>Ask an administrator to configure supported demo services.</span></div>
      ) : (
        <form onSubmit={submit}>
          <section className="form-section">
            <header className="form-section-heading"><span>01</span><div><h2>Change information</h2><p>Name the temporary action and explain the operational context.</p></div></header>
            <div className="form-grid">
              <div className="form-field full"><label htmlFor="title">Change title</label><input className="input" id="title" name="title" value={form.title} onChange={updateField} required minLength={3} maxLength={100} placeholder="e.g. Temporarily enable gateway diagnostics" /><small className="field-help">{form.title.length}/100 characters</small></div>
              <div className="form-field full"><label htmlFor="description">Description <span>optional</span></label><textarea className="textarea" id="description" name="description" value={form.description} onChange={updateField} maxLength={500} placeholder="What is changing and what is the expected operational impact?" /></div>
              <div className="form-field full"><label htmlFor="reason">Reason / justification</label><textarea className="textarea" id="reason" name="reason" value={form.reason} onChange={updateField} maxLength={500} required placeholder="Why is this temporary change needed?" /></div>
              <div className="form-field"><label htmlFor="riskLevel">Risk level</label><select className="select" id="riskLevel" name="riskLevel" value={form.riskLevel} onChange={updateField}>{['low', 'medium', 'high', 'critical'].map((risk) => <option value={risk} key={risk}>{risk}</option>)}</select></div>
            </div>
          </section>

          <section className="form-section">
            <header className="form-section-heading"><span>02</span><div><h2>Infrastructure service</h2><p>Targets are selected from the server-registered service catalog; no URL is accepted.</p></div></header>
            <div className="form-grid">
              <div className="form-field"><label htmlFor="target">Service</label><select className="select" id="target" name="target" value={form.target} onChange={updateField}>{services.map((service) => <option value={service.key} key={service.key}>{service.name} · {service.environment}</option>)}</select></div>
              <div className="form-field"><label>Environment</label><input className="input" value={selectedService?.environment || ''} readOnly aria-readonly="true" /></div>
              <div className="form-field full"><label htmlFor="field">Revert verification condition</label><select className="select" id="field" name="field" value={form.field} onChange={updateField}>{supportedFields.map((field) => <option value={field} key={field}>{fieldLabels[field] || field}</option>)}</select>
                <small className="field-help">The server will verify {form.field} equals its saved baseline: <span className="mono">{JSON.stringify(expectedValue)}</span></small>
              </div>
              <div className="form-field"><label htmlFor="currentValue">Temporary value</label><input className="input" id="currentValue" name="currentValue" value={form.currentValue} onChange={updateField} required maxLength={200} /><small className="field-help">The state being temporarily applied.</small></div>
              <div className="form-field"><label htmlFor="previousValue">Baseline value</label><input className="input" id="previousValue" name="previousValue" value={form.previousValue} onChange={updateField} required maxLength={200} /><small className="field-help">Reference value before the change.</small></div>
            </div>
          </section>

          <section className="form-section">
            <header className="form-section-heading"><span>03</span><div><h2>Ownership and expiry</h2><p>The authenticated user is recorded as owner. Expiry is required and must be in the future.</p></div></header>
            <div className="form-grid">
              <div className="form-field"><label>Owner</label><input className="input" value={`${user?.fullName || 'Signed-in user'} · ${user?.role?.replace('_', ' ') || 'engineer'}`} readOnly aria-readonly="true" /></div>
              <div className="form-field"><label htmlFor="expiresAt">Expires at</label><input className="input" type="datetime-local" id="expiresAt" name="expiresAt" min={expiryMin} value={form.expiresAt} onChange={updateField} required /><small className="field-help">Local time · {formatDate(new Date(form.expiresAt))}</small></div>
            </div>
          </section>

          <section className="form-section">
            <header className="form-section-heading"><span>04</span><div><h2>Rollback instructions</h2><p>Make the safe return path clear to the person who will execute it.</p></div></header>
            <div className="form-field"><label htmlFor="rollbackInstructions">Rollback steps</label><textarea className="textarea" id="rollbackInstructions" name="rollbackInstructions" value={form.rollbackInstructions} onChange={updateField} maxLength={1000} required placeholder="Describe the exact steps to restore the baseline configuration." /><small className="field-help">{form.rollbackInstructions.length}/1000 characters</small></div>
          </section>

          <AIAnalysisActions
            draft={aiDraft}
            analyses={['risk_analysis', 'rollback_plan']}
            title="Optional draft assistance"
            description="Request risk or rollback suggestions for this unsaved draft. Recommendations are not saved to the change or applied to infrastructure."
            disabled={!selectedService || form.title.trim().length < 3}
          />

          <div className="form-actions"><Link className="button button-secondary" to="/changes">Cancel</Link><button className="button button-primary" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle size={14} className="spin" /> Saving…</> : <><CheckCircle2 size={14} /> Create change <ArrowRight size={14} /></>}</button></div>
        </form>
      )}
      <div className="verification-callout" style={{ marginTop: 16 }}><ShieldCheck size={16} /><div><strong>Evidence stays server-controlled</strong><p>Only the change ID is sent when verification runs. PutBack resolves the registered target and compares its actual response with the immutable baseline condition.</p></div></div>
    </div>
  )
}
