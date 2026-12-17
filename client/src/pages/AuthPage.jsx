import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCheck,
  Eye,
  EyeOff,
  Fingerprint,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
} from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Brand from '../components/Brand'
import { useToast } from '../components/ToastProvider'
import { apiError } from '../lib/format'

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register'
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [values, setValues] = useState({ fullName: '', email: '', password: '' })

  if (user) return <Navigate to="/dashboard" replace />

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (isRegister && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(values.password)) {
      setError('Use at least 8 characters with uppercase, lowercase, a number and a symbol.')
      return
    }
    setLoading(true)
    try {
      if (isRegister) await register({ fullName: values.fullName.trim(), email: values.email.trim(), password: values.password })
      else await login({ email: values.email.trim(), password: values.password })
      toast.success(isRegister ? 'Your engineer account is ready.' : 'Welcome back to PutBack.')
      navigate('/dashboard')
    } catch (requestError) {
      const message = apiError(requestError, 'Unable to authenticate. Check your details and retry.')
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  return (
    <main className="auth-screen">
      <aside className="auth-aside">
        <Brand />
        <div className="auth-aside-copy">
          <span className="eyebrow">Operational evidence</span>
          <h1>Temporary changes.<br /><span className="mint-text">Verified reversions.</span></h1>
          <p>Keep infrastructure changes accountable from the first edit to the final observed revert.</p>
          <div className="auth-flow-visual" aria-label="Verification workflow">
            <div className="auth-flow-step"><RotateCcw size={15} /><span>Record the change and its baseline</span></div>
            <div className="auth-flow-step"><Fingerprint size={15} /><span>Verify server-observed configuration</span></div>
            <div className="auth-flow-step"><CheckCheck size={15} /><span>Close with immutable evidence</span></div>
          </div>
        </div>
        <div className="auth-aside-bottom">PUTBACK / EVIDENCE-BASED CHANGE CONTROL</div>
      </aside>

      <section className="auth-main">
        <div className="auth-card">
          <div className="auth-card-head">
            <Link to="/" className="auth-back"><ArrowLeft size={14} /> Back to home</Link>
            <h2>{isRegister ? 'Create your account' : 'Sign in to PutBack'}</h2>
            <p>{isRegister ? 'Start tracking the changes your team needs to remember.' : 'Continue to your change-control workspace.'}</p>
          </div>
          {error && <div className="inline-alert auth-feedback" role="alert">{error}</div>}
          <form className="auth-form" onSubmit={submit} noValidate>
            {isRegister && (
              <div className="form-field">
                <label htmlFor="fullName">Full name</label>
                <input className="input" id="fullName" name="fullName" autoComplete="name" value={values.fullName} onChange={update} required minLength={2} maxLength={100} />
              </div>
            )}
            <div className="form-field">
              <label htmlFor="email">Work email</label>
              <input className="input" id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={update} required />
            </div>
            <div className="form-field">
              <label htmlFor="password">Password</label>
              <div className="password-field">
                <input className="input" id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} value={values.password} onChange={update} required minLength={8} />
                <button className="icon-button" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isRegister && <small className="field-help">8+ characters with uppercase, lowercase, number and symbol.</small>}
            </div>
            <button type="submit" className="button button-primary auth-submit" disabled={loading}>
              {loading ? <><LoaderCircle size={15} className="spin" /> Creating secure session…</> : isRegister ? 'Create engineer account' : 'Sign in'}
            </button>
          </form>
          <div className="auth-footer-links">
            <span>{isRegister ? 'Already have a workspace account?' : 'New to PutBack?'}</span>
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create account'}</Link>
          </div>
          <div className="auth-security-note"><LockKeyhole size={13} /><span>Role permissions are enforced by the API. Public registration creates an engineer account.</span></div>
        </div>
      </section>
    </main>
  )
}
