import { useEffect, useState } from 'react'
import { KeyRound, LogOut, MonitorCog, Moon, Shield, UserRound } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ToastProvider'
import { initials } from '../lib/format'

const preferenceKey = 'putback_preferences'

function getPreferences() {
  try {
    return JSON.parse(localStorage.getItem(preferenceKey)) || { compactTables: false }
  } catch {
    return { compactTables: false }
  }
}

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const [preferences, setPreferences] = useState(getPreferences)

  useEffect(() => {
    document.documentElement.dataset.density = preferences.compactTables ? 'compact' : 'comfortable'
    localStorage.setItem(preferenceKey, JSON.stringify(preferences))
  }, [preferences])

  function updateCompact(event) {
    const compactTables = event.target.checked
    setPreferences((current) => ({ ...current, compactTables }))
    toast.success(`Table density set to ${compactTables ? 'compact' : 'comfortable'}.`)
  }

  function signOut() {
    logout()
    toast.info('You have been signed out.')
  }

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow">Account workspace</span><h1>Settings</h1><p>Review your account and the preferences applied in this browser.</p></div></div>
      <div className="settings-grid">
        <section className="panel">
          <header className="panel-header"><div><h2>Profile</h2><p>Authenticated account information</p></div><UserRound size={15} className="muted" /></header>
          <div className="panel-body">
            <div className="settings-profile"><span className="avatar">{initials(user?.fullName)}</span><div><strong>{user?.fullName}</strong><small>{user?.email}</small></div></div>
            <div className="preference-row"><div><strong>Role</strong><small>Permissions are enforced by the Express API.</small></div><span className="status-badge">{user?.role?.replace('_', ' ')}</span></div>
            <div className="preference-row"><div><strong>Session</strong><small>JWT access token stored for this browser session.</small></div><span className="status-badge status-active">Authenticated</span></div>
          </div>
        </section>
        <section className="panel">
          <header className="panel-header"><div><h2>Preferences</h2><p>Local interface settings</p></div><MonitorCog size={15} className="muted" /></header>
          <div className="panel-body">
            <div className="preference-row"><div><strong><Moon size={13} className="settings-inline-icon" /> Dark graphite theme</strong><small>The PutBack dark interface is active; a light theme is not currently available.</small></div><span className="status-badge status-active">Active</span></div>
            <div className="preference-row"><div><strong>Compact table density</strong><small>Reduces row padding on ledger and audit tables in this browser.</small></div><input className="preference-checkbox" type="checkbox" checked={preferences.compactTables} onChange={updateCompact} aria-label="Enable compact table density" /></div>
            <div className="preference-row"><div><strong>Optional AI recommendations</strong><small>Requests are user-triggered; deterministic recommendations remain available when OpenRouter is not configured.</small></div><span className="status-badge status-active">Optional</span></div>
          </div>
        </section>
        <section className="panel">
          <header className="panel-header"><div><h2>Security</h2><p>PutBack does not expose backend secrets to the frontend.</p></div><Shield size={15} className="muted" /></header>
          <div className="panel-body">
            <div className="preference-row"><div><strong><KeyRound size={13} className="settings-inline-icon" /> Credentials</strong><small>Passwords, database credentials and internal verification secrets are never displayed here.</small></div><span className="status-badge status-active">Protected</span></div>
            <button type="button" className="button button-danger" onClick={signOut}><LogOut size={14} /> Sign out</button>
          </div>
        </section>
      </div>
    </div>
  )
}
