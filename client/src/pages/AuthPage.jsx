import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [values, setValues] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'engineer',
  })

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isRegister) await register(values)
      else await login({ email: values.email, password: values.password })
      navigate('/dashboard')
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to authenticate')
    } finally {
      setLoading(false)
    }
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  return (
    <main className="min-h-screen grid place-items-center px-5">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171d1b] p-7 shadow-2xl">
        <div className="mb-8">
          <p className="font-mono text-xs tracking-[0.22em] text-emerald-400">PUTBACK</p>
          <h1 className="mt-3 text-2xl font-semibold">{isRegister ? 'Create account' : 'Sign in'}</h1>
          <p className="mt-2 text-sm text-slate-400">
            Evidence-based temporary infrastructure changes.
          </p>
        </div>
        {error && <div role="alert" className="mb-4 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</div>}
        <form className="space-y-4" onSubmit={submit}>
          {isRegister && (
            <label className="block text-sm">
              Full name
              <input className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" name="fullName" value={values.fullName} onChange={update} required />
            </label>
          )}
          <label className="block text-sm">
            Email
            <input className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" type="email" name="email" value={values.email} onChange={update} required />
          </label>
          <label className="block text-sm">
            Password
            <input className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2.5" type="password" name="password" value={values.password} onChange={update} required minLength={8} />
          </label>
          {isRegister && (
            <label className="block text-sm">
              Role
              <select className="mt-2 w-full rounded-lg border border-white/10 bg-[#171d1b] px-3 py-2.5" name="role" value={values.role} onChange={update}>
                <option value="engineer">Engineer</option>
                <option value="team_lead">Team lead</option>
              </select>
            </label>
          )}
          <button disabled={loading} className="w-full rounded-lg bg-emerald-400 px-4 py-2.5 font-semibold text-emerald-950 disabled:opacity-60">
            {loading ? 'Working...' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-400">
          {isRegister ? 'Already have an account?' : 'New to PutBack?'}{' '}
          <Link className="text-emerald-400" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create account'}
          </Link>
        </p>
      </section>
    </main>
  )
}
