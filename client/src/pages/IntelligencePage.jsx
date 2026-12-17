import { AlertTriangle, BrainCircuit, CheckCheck, Compass, Sparkles } from 'lucide-react'

const concepts = [
  [Compass, 'Risk assessment', 'Structured context to support operational review.'],
  [AlertTriangle, 'Rollback planning', 'A human-reviewed checklist grounded in the change record.'],
  [CheckCheck, 'Verification recommendations', 'Suggestions that never determine verification success.'],
]

export default function IntelligencePage() {
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">Assistive layer · optional</span><h1>PutBack Intelligence</h1><p>AI may help summarize context. It will never control infrastructure or decide whether a revert is verified.</p></div><Sparkles size={19} className="muted" /></div>
      <div className="inline-alert inline-info"><BrainCircuit size={15} /><span>AI assistance is currently unavailable. No OpenRouter request is made in this phase; there are no generated or fallback AI responses.</span></div>
      <section className="panel" style={{ marginTop: 13 }}>
        <div className="ai-unavailable"><BrainCircuit size={29} /><h2>Intelligence is not connected</h2><p>OpenRouter usage is intentionally paused. The core product continues to work without AI, and verification remains a deterministic server-side HTTP check.</p></div>
      </section>
      <div className="feature-grid intelligence-concepts" style={{ marginTop: 13 }}>
        {concepts.map(([Icon, title, description]) => <article className="feature-card" key={title}><Icon className="feature-card-icon" size={18} /><h3>{title}</h3><p>{description}</p><span className="status-badge status-pending"><span className="status-dot" />Unavailable</span></article>)}
      </div>
    </div>
  )
}
