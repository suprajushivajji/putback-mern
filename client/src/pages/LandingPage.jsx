import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Cloud,
  Code2,
  Database,
  FileCheck2,
  GitBranch,
  GitPullRequest,
  Layers3,
  LockKeyhole,
  Menu,
  Network,
  RotateCcw,
  ServerCog,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand'

const featureCards = [
  { icon: ShieldCheck, title: 'Evidence, not assumptions', text: 'Compare server-observed state against an immutable revert condition before a change can be marked verified.' },
  { icon: Clock3, title: 'Expiry intelligence', text: 'Surface upcoming and overdue changes with accountable owners and clear next steps.' },
  { icon: ServerCog, title: 'Isolated Demo Lab', text: 'Exercise temporary configuration changes in per-user simulated infrastructure backed by MongoDB.' },
  { icon: GitPullRequest, title: 'Role-based approvals', text: 'Keep extension decisions with team leads and preserve a complete decision trail.' },
  { icon: BarChart3, title: 'Operational analytics', text: 'Read change trends, risk distribution and service breakdowns directly from persisted records.' },
  { icon: FileCheck2, title: 'Durable audit history', text: 'Trace who changed what, which check ran, what it observed and how the change ended.' },
  { icon: Code2, title: 'AI stays optional', text: 'Keep the critical verification path deterministic. Intelligence is an assistive layer, never a gate.' },
]
const currentYear = new Date().getFullYear()

const showcaseCards = [
  ['Overview', 'Live analytics from the MongoDB dashboard APIs'],
  ['Change ledger', 'Searchable change records with ownership and expiry'],
  ['Verification evidence', 'Expected and observed state recorded per attempt'],
  ['Infrastructure lab', 'Per-user simulated service configuration'],
]

const stageDescriptions = [
  ['Record a temporary change', 'Capture its service, reason, owner, risk and rollback instructions before the change gets lost in operational noise.'],
  ['Track expiry and ownership', 'Keep the deadline visible, raise the overdue signal and make responsibility unambiguous.'],
  ['Execute a real verification check', 'Send the change ID to the API. The server selects a trusted target and checks the persisted demo configuration.'],
  ['Close with recorded evidence', 'Store the observed value, result, actor, response status and duration alongside the audit trail.'],
]

function ProductPreview() {
  return (
    <div className="preview-window" aria-label="Illustrative PutBack dashboard interface">
      <div className="preview-topbar">
        <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
        <span>PUTBACK / OVERVIEW</span>
        <span className="preview-live">SIMULATED UI</span>
      </div>
      <div className="preview-body">
        <div className="preview-sidebar" aria-hidden="true">
          <div className="mini-brand">PB / PUTBACK</div>
          <span className="active"><BarChart3 size={10} /> Overview</span>
          <span><Layers3 size={10} /> Changes</span>
          <span><ShieldCheck size={10} /> Evidence</span>
          <span><ServerCog size={10} /> Demo Lab</span>
        </div>
        <div className="preview-main">
          <div className="preview-title"><span>Change control</span><span className="mono subtle">YOUR WORKSPACE</span></div>
          <div className="preview-metrics" aria-hidden="true">
            {['Active changes', 'Due soon', 'Verified'].map((label) => (
              <div className="preview-metric" key={label}><small>{label}</small><strong>—</strong></div>
            ))}
          </div>
          <div className="preview-change">
            <div className="preview-change-heading"><span>Temporary configuration change</span><small>AWAITING REVERT</small></div>
            <div className="preview-code"><span>target</span><span>api-gateway</span><span>condition</span><b>debugEnabled = false</b></div>
            <div className="preview-verify"><span className="preview-verify-icon"><Check size={11} /></span><span>Observed value is recorded with each verification attempt</span></div>
          </div>
          <div className="preview-chart" aria-hidden="true">{[26, 39, 31, 57, 46, 69, 51, 79, 58, 88, 70, 96].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>
        </div>
      </div>
    </div>
  )
}

function ShowcaseScreen({ index }) {
  return (
    <div className="showcase-screen" aria-hidden="true">
      <div className="showcase-screen-side" />
      <div className="showcase-screen-main">
        <div className="fake-line short" />
        <div className="fake-line medium" />
        {index % 2 === 0 ? (
          <>
            <div className="fake-row"><i /><i /><i /></div>
            <div className="fake-row"><i /><i /><i /></div>
            <div className="fake-row"><i /><i /><i /></div>
          </>
        ) : (
          <div className="workflow-evidence"><div>Expected<b>recorded</b></div><div>Observed<b>verified</b></div></div>
        )}
      </div>
    </div>
  )
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [debugEnabled, setDebugEnabled] = useState(true)
  const [activeStage, setActiveStage] = useState(0)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible) setActiveStage(Number(visible.target.dataset.workflowStage))
    }, { threshold: [0.35, 0.6, 0.85] })
    document.querySelectorAll('[data-workflow-stage]').forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  const navItems = [
    ['Product', '#product'],
    ['How it works', '#workflow'],
    ['Features', '#features'],
    ['Documentation', 'https://github.com/suprajushivajji/putback-mern/tree/main/docs'],
    ['GitHub', 'https://github.com/suprajushivajji/putback-mern'],
  ]

  return (
    <div className="landing">
      <div className="public-nav-wrap">
        <nav className="public-nav" aria-label="Primary navigation">
          <Brand />
          <div className={`public-nav-links${menuOpen ? ' open' : ''}`}>
            {navItems.map(([label, href]) => (
              <a key={label} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined} onClick={() => setMenuOpen(false)}>
                {label}
              </a>
            ))}
          </div>
          <div className="public-nav-actions">
            <Link className="public-nav-signin" to="/login">Sign in</Link>
            <Link className="button button-primary" to="/register">Launch dashboard <ArrowUpRight size={14} /></Link>
            <button type="button" className="icon-button mobile-nav-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </nav>
      </div>

      <main>
        <section className="hero-section" id="product">
          <motion.div
            className="hero-copy"
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .55, ease: 'easeOut' }}
          >
            <span className="eyebrow">Evidence-based change control</span>
            <h1>Temporary changes.<span>Verified reversions.</span></h1>
            <p>Track temporary infrastructure changes, prevent forgotten rollbacks and close every change with verifiable evidence.</p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/register">Get started <ArrowRight size={15} /></Link>
              <a className="button button-secondary" href="#demo-preview">Explore demo <ArrowDownRight size={15} /></a>
            </div>
            <div className="hero-footnote"><ShieldCheck size={14} /> Deterministic verification. No AI in the decision path.</div>
          </motion.div>
          <motion.div
            className="hero-visual"
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .7, delay: .12, ease: 'easeOut' }}
          >
            <div className="hero-glow" />
            <ProductPreview />
            <div className="hero-connection"><Network size={13} /> INTERNAL CHECK <span>→</span> RECORDED EVIDENCE</div>
          </motion.div>
        </section>

        <div className="trusted-row" aria-label="Platform characteristics">
          <span>Built for operational clarity</span>
          <span>MongoDB persistence</span><span>Server-side verification</span><span>Role-aware workflow</span><span>Audit by default</span>
        </div>

        <section className="landing-section">
          <div className="page-container">
            <div className="section-heading">
              <span className="eyebrow">The operational gap</span>
              <h2>Temporary changes have a way of becoming permanent.</h2>
              <p>PutBack gives each short-lived change a clear owner, an expiry and a verified ending.</p>
            </div>
            <div className="problem-grid">
              {[
                [CircleAlert, 'Forgotten temporary changes', 'Debug flags and maintenance switches outlive the incident that justified them.'],
                [FileCheck2, 'Missing verification evidence', 'A checkbox is not proof that infrastructure returned to its baseline state.'],
                [GitBranch, 'Unclear accountability', 'Without a recorded owner and decision trail, teams lose the context to act confidently.'],
              ].map(([Icon, title, text]) => (
                <article className="problem-card" key={title}>
                  <span className="problem-icon"><Icon size={18} /></span><h3>{title}</h3><p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section workflow-section" id="workflow">
          <div className="page-container workflow-layout">
            <div>
              <div className="section-heading">
                <span className="eyebrow">A controlled lifecycle</span>
                <h2>From temporary change to evidence-backed closure.</h2>
                <p>A short, traceable workflow keeps the rollback part of the change—not a follow-up task.</p>
              </div>
              <div className="workflow-steps">
                {stageDescriptions.map(([title, text], index) => (
                  <article
                    className={`workflow-step${activeStage === index ? ' active' : ''}`}
                    data-workflow-stage={index}
                    key={title}
                  >
                    <span className="step-number">0{index + 1}</span>
                    <div><h3>{title}</h3><p>{text}</p></div>
                  </article>
                ))}
              </div>
            </div>
            <div className="workflow-visual" aria-live="polite">
              <div className="workflow-visual-top"><span>PUTBACK / CHANGE LIFECYCLE</span><span className="preview-live">STAGE 0{activeStage + 1}</span></div>
              <div className="workflow-diagram">
                <div className="workflow-node"><span className="workflow-node-icon"><ServerCog size={18} /></span><strong>Infrastructure state</strong><small>api-gateway / config</small></div>
                <div className="workflow-arrow"><ArrowRight size={20} /></div>
                <div className="workflow-node"><span className="workflow-node-icon"><ShieldCheck size={18} /></span><strong>Verification engine</strong><small>trusted internal target</small></div>
              </div>
              <div className="workflow-evidence">
                <div>EXPECTED STATE<b>debugEnabled = false</b></div>
                <div>OBSERVED STATE<b>{activeStage === 2 ? 'captured by server' : 'recorded on check'}</b></div>
                <div>ACTOR & TIME<b>attributed to request</b></div>
                <div>CHANGE STATUS<b>{activeStage === 3 ? 'closed with evidence' : 'active until verified'}</b></div>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section illustration-section" id="demo-preview">
          <div className="page-container illustration-layout">
            <div className="section-heading">
              <span className="eyebrow">A clear distinction</span>
              <h2>Observe the difference between “looks reverted” and “was verified.”</h2>
              <p>Try the illustrative preview. It demonstrates the product concept only; it is not a live check or evidence record.</p>
              <div className="hero-actions"><Link className="button button-primary" to="/login">Open the Demo Lab <ArrowRight size={14} /></Link></div>
            </div>
            <div className="illustration-panel">
              <header><strong>Illustrative verification preview</strong><span>NOT LIVE EVIDENCE</span></header>
              <div className="illustration-state">
                <div><small>SIMULATED API GATEWAY</small><strong>debugEnabled</strong></div>
                <strong className={debugEnabled ? 'state-bad' : 'state-good'}>{String(debugEnabled)}</strong>
              </div>
              <div className="illustration-state">
                <div><small>EXPECTED REVERT CONDITION</small><strong>debugEnabled = false</strong></div>
                <strong className={debugEnabled ? 'state-bad' : 'state-good'}>{debugEnabled ? 'MISMATCH' : 'MATCH'}</strong>
              </div>
              <div className={`inline-alert${debugEnabled ? '' : ' inline-success'}`}>
                {debugEnabled ? <CircleAlert size={15} /> : <CheckCheck size={15} />}
                <span>{debugEnabled ? 'Observed debugEnabled=true. The change remains active.' : 'Observed debugEnabled=false. Revert condition matches.'}</span>
              </div>
              <div className="illustration-actions">
                <span className="illustration-note">Illustration state only · No API request is made</span>
                <button className="button button-secondary button-small" type="button" onClick={() => setDebugEnabled((value) => !value)}>
                  <RotateCcw size={13} /> {debugEnabled ? 'Illustrate revert' : 'Restore preview'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="page-container">
            <div className="section-heading">
              <span className="eyebrow">Built around proof</span>
              <h2>Control the full lifecycle, without adding ceremony.</h2>
              <p>Focused tools for safe temporary changes, operational evidence and clear accountability.</p>
            </div>
            <div className="feature-grid">
              {featureCards.map(({ icon: Icon, title, text }) => (
                <article className="feature-card" key={title}>
                  <Icon className="feature-card-icon" size={18} /><h3>{title}</h3><p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section showcase-section" id="screens">
          <div className="page-container">
            <div className="section-heading">
              <span className="eyebrow">One operational workspace</span>
              <h2>See the whole story, from the change to its evidence.</h2>
              <p>These are illustrative screen previews. Live workspace data appears after sign-in.</p>
            </div>
            <div className="showcase-grid">
              {showcaseCards.map(([title, text], index) => (
                <article className="showcase-card" key={title}>
                  <div className="showcase-copy"><div><h3>{title}</h3><p>{text}</p></div><ChevronRight size={15} className="muted" /></div>
                  <ShowcaseScreen index={index} />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="page-container illustration-layout">
            <div className="section-heading">
              <span className="eyebrow">Engineering foundations</span>
              <h2>A familiar stack. A stricter verification path.</h2>
              <p>PutBack keeps persistence, authorization and revert checks in the systems designed to enforce them.</p>
            </div>
            <div className="tech-row">
              {[
                [Layers3, 'React + Vite'], [Cloud, 'Express REST API'], [Database, 'MongoDB + Mongoose'],
                [LockKeyhole, 'JWT + role controls'], [ShieldCheck, 'Server-side HTTP checks'],
              ].map(([Icon, label]) => <span className="tech-pill" key={label}><Icon size={15} />{label}</span>)}
              <span className="tech-pill"><Sparkles size={15} />Optional AI recommendations · never in the verification path</span>
            </div>
          </div>
        </section>

        <section className="page-container cta-section">
          <span className="eyebrow">Close the loop</span>
          <h2>Every temporary change deserves a verified ending.</h2>
          <p>Keep the owner, expiry, rollback and evidence connected in one operational record.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/register">Launch PutBack <ArrowRight size={15} /></Link>
            <a className="button button-secondary" href="https://github.com/suprajushivajji/putback-mern" target="_blank" rel="noreferrer">View GitHub repository <ArrowUpRight size={14} /></a>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="page-container">
          <div className="footer-main">
            <div className="footer-brand">
              <Brand />
              <p>Temporary changes. Verified reversions. An evidence-based infrastructure change management project.</p>
            </div>
            <div className="footer-column"><h3>Product</h3><a href="#product">Overview</a><a href="#workflow">How it works</a><a href="#features">Features</a><Link to="/login">Sign in</Link></div>
            <div className="footer-column"><h3>Resources</h3><a href="https://github.com/suprajushivajji/putback-mern/tree/main/docs" target="_blank" rel="noreferrer">Documentation</a><a href="https://github.com/suprajushivajji/putback-mern" target="_blank" rel="noreferrer">GitHub repository</a></div>
            <div className="footer-column"><h3>Project</h3><a href="https://github.com/suprajushivajji/putback-mern" target="_blank" rel="noreferrer">Supraj U Shivajji</a><a href="https://github.com/suprajushivajji/putback-mern" target="_blank" rel="noreferrer">Frigga Cloud assessment</a><span className="muted">Independent assessment project</span></div>
          </div>
          <div className="footer-bottom"><span>© {currentYear} PutBack · Independent assessment project</span><span>Not an official Frigga Cloud product.</span></div>
        </div>
      </footer>
    </div>
  )
}
