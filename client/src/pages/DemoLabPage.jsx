import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, LoaderCircle, RotateCcw, ServerCog, ShieldCheck, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listDemoStates, listServices, updateDemoState } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import { useToast } from '../components/ToastProvider'
import Modal from '../components/ui/Modal'

const toggles = [
  ['debugEnabled', 'Debug logging'],
  ['maintenanceEnabled', 'Maintenance mode'],
  ['featureFlagEnabled', 'Feature flag'],
]

export default function DemoLabPage() {
  const toast = useToast()
  const [services, setServices] = useState([])
  const [states, setStates] = useState([])
  const [selectedKey, setSelectedKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingKey, setSavingKey] = useState('')
  const [replicaDraft, setReplicaDraft] = useState({})
  const [resetTarget, setResetTarget] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [serviceItems, stateItems] = await Promise.all([listServices(), listDemoStates()])
      setServices(serviceItems)
      setStates(stateItems)
      setSelectedKey((current) => current || stateItems[0]?.serviceKey || '')
      setReplicaDraft(Object.fromEntries(stateItems.map((state) => [state.serviceKey, String(state.replicaCount)])))
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load isolated infrastructure state.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const selectedState = useMemo(() => states.find((state) => state.serviceKey === selectedKey), [states, selectedKey])

  async function savePatch(serviceKey, patch) {
    setSavingKey(serviceKey)
    setError('')
    try {
      const updated = await updateDemoState(serviceKey, patch)
      setStates((current) => current.map((item) => item.serviceKey === serviceKey ? updated : item))
      if (patch.replicaCount !== undefined) setReplicaDraft((current) => ({ ...current, [serviceKey]: String(updated.replicaCount) }))
      toast.success(`${serviceKey} configuration saved to MongoDB.`)
    } catch (requestError) {
      const message = apiError(requestError, 'Unable to update simulated service state.')
      setError(message)
      toast.error(message)
    } finally {
      setSavingKey('')
    }
  }

  async function resetToBaseline() {
    if (!resetTarget) return
    const state = resetTarget
    await savePatch(state.serviceKey, {
      debugEnabled: state.baseline.debugEnabled,
      maintenanceEnabled: state.baseline.maintenanceEnabled,
      featureFlagEnabled: state.baseline.featureFlagEnabled,
      replicaCount: state.baseline.replicaCount,
    })
    setResetTarget(null)
  }

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Isolated simulation environment</span><h1>Demo infrastructure lab</h1><p>Change persisted service configuration for your account, then verify the revert through a real server-side HTTP request.</p></div>
        <Link className="button button-primary" to="/changes/new"><ShieldCheck size={14} /> Create a tracked change</Link>
      </div>
      <div className="inline-alert inline-info" style={{ marginBottom: 13 }}><ServerCog size={15} /><span><strong>Simulated infrastructure.</strong> These controls modify this user's MongoDB-backed DemoServiceState only; they do not change production systems.</span></div>
      {error && <div className="inline-alert" role="alert">{error}<button type="button" className="button button-quiet button-small" onClick={load}>Retry</button></div>}
      {loading ? <div className="demo-grid">{Array.from({ length: 4 }, (_, index) => <div className="demo-card" key={index}><div className="skeleton" /><div className="skeleton" style={{ marginTop: 16 }} /></div>)}</div> : !states.length ? (
        <div className="panel empty-state"><ServerCog size={20} /><strong>No simulated services available</strong><span>Service states will be initialized for this user when the lab loads.</span></div>
      ) : (
        <>
          <div className="demo-lab-layout">
            <section className="demo-grid">
              {states.map((state) => {
                const service = services.find((item) => item.key === state.serviceKey)
                return (
                  <article className={`demo-card${selectedKey === state.serviceKey ? ' demo-card-selected' : ''}`} key={state.serviceKey}>
                    <div className="demo-card-head">
                      <button type="button" className="demo-card-select" onClick={() => setSelectedKey(state.serviceKey)} aria-pressed={selectedKey === state.serviceKey}>
                        <span className="demo-service-icon"><ServerCog size={16} /></span>
                        <span><h3>{service?.name || state.serviceKey}</h3><p>{service?.environment || 'simulated'} · {service?.criticality || 'service'} criticality</p></span>
                      </button>
                      {savingKey === state.serviceKey && <LoaderCircle size={14} className="spin mint-text" aria-label="Saving service configuration" />}
                    </div>
                    <div className="demo-control-list">
                      {toggles.map(([field, label]) => (
                        <div className="demo-toggle-row" key={field}>
                          <span>{label}<small className="control-state">{state[field] ? 'Enabled' : 'Disabled'}</small></span>
                          <button
                            type="button"
                            className="toggle"
                            role="switch"
                            aria-checked={Boolean(state[field])}
                            aria-label={`${label} for ${service?.name || state.serviceKey}`}
                            disabled={savingKey === state.serviceKey}
                            onClick={() => savePatch(state.serviceKey, { [field]: !state[field] })}
                          />
                        </div>
                      ))}
                      <div className="demo-toggle-row">
                        <span>Replica count<small className="control-state">Baseline {state.baseline?.replicaCount ?? 3}</small></span>
                        <div className="replica-control">
                          <input className="input" type="number" min="0" max="100" aria-label={`Replica count for ${service?.name || state.serviceKey}`} value={replicaDraft[state.serviceKey] ?? state.replicaCount} disabled={savingKey === state.serviceKey} onChange={(event) => setReplicaDraft((current) => ({ ...current, [state.serviceKey]: event.target.value }))} onBlur={() => {
                            const value = Number(replicaDraft[state.serviceKey])
                            if (Number.isInteger(value) && value >= 0 && value <= 100 && value !== state.replicaCount) savePatch(state.serviceKey, { replicaCount: value })
                          }} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
                          {state.replicaCount === state.baseline?.replicaCount && <Check size={13} className="mint-text" aria-label="At baseline" />}
                        </div>
                      </div>
                    </div>
                    <div className="demo-card-footer"><span className="table-mono">Updated {formatDate(state.updatedAt, { dateStyle: 'short', timeStyle: 'short' })}</span><button type="button" className="button button-quiet button-small" onClick={() => setResetTarget(state)} disabled={savingKey === state.serviceKey}><RotateCcw size={12} /> Reset</button></div>
                  </article>
                )
              })}
            </section>
            <aside className="demo-side-panel">
              <section className="panel">
                <header className="panel-header"><div><h2>Selected configuration</h2><p>{services.find((service) => service.key === selectedKey)?.name || selectedKey}</p></div><SlidersHorizontal size={15} className="muted" /></header>
                <div className="panel-body"><pre className="demo-config">{JSON.stringify(selectedState ? {
                  serviceKey: selectedState.serviceKey,
                  debugEnabled: selectedState.debugEnabled,
                  maintenanceEnabled: selectedState.maintenanceEnabled,
                  featureFlagEnabled: selectedState.featureFlagEnabled,
                  replicaCount: selectedState.replicaCount,
                  baseline: selectedState.baseline,
                  updatedAt: selectedState.updatedAt,
                } : {}, null, 2)}</pre></div>
              </section>
              <div className="verification-callout" style={{ marginTop: 11 }}><ShieldCheck size={16} /><div><strong>Verify the revert, not the toggle</strong><p>Create a temporary change with its saved baseline condition. A check observes this persisted simulated state over an internal HTTP endpoint.</p></div></div>
              <div className="inline-alert inline-info" style={{ marginTop: 11 }}><TriangleAlert size={14} /><span>Use the environment badge on each service card to distinguish production-shaped demo data from live systems.</span></div>
            </aside>
          </div>
        </>
      )}
      {resetTarget && <Modal title={`Reset ${services.find((service) => service.key === resetTarget.serviceKey)?.name || resetTarget.serviceKey}?`} description="This writes the stored baseline values to your isolated MongoDB demo state." onClose={() => setResetTarget(null)}><div className="evidence-grid"><div className="evidence-item"><small>Debug</small><strong>{String(resetTarget.baseline.debugEnabled)}</strong></div><div className="evidence-item"><small>Maintenance</small><strong>{String(resetTarget.baseline.maintenanceEnabled)}</strong></div><div className="evidence-item"><small>Feature flag</small><strong>{String(resetTarget.baseline.featureFlagEnabled)}</strong></div><div className="evidence-item"><small>Replicas</small><strong>{resetTarget.baseline.replicaCount}</strong></div></div><div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setResetTarget(null)}>Cancel</button><button type="button" className="button button-primary" onClick={resetToBaseline}>Reset to baseline</button></div></Modal>}
    </div>
  )
}
