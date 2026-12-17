import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  BellRing,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Command,
  FilePlus2,
  Gauge,
  GitPullRequest,
  Menu,
  Search,
  ServerCog,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { initials } from '../lib/format'
import Brand from './Brand'

const primaryLinks = [
  { to: '/dashboard', label: 'Overview', icon: Gauge, end: true },
  { to: '/changes', label: 'Change ledger', icon: Archive },
  { to: '/changes/new', label: 'Create change', icon: FilePlus2 },
]

const evidenceLinks = [
  { to: '/verifications', label: 'Verification center', icon: ShieldCheck },
  { to: '/demo', label: 'Demo infrastructure lab', icon: ServerCog },
  { to: '/extensions', label: 'Extension approvals', icon: GitPullRequest, leadOnly: true },
  { to: '/audit', label: 'Audit logs', icon: ClipboardCheck },
  { to: '/intelligence', label: 'PutBack Intelligence', icon: Sparkles },
]

const titleByPath = {
  '/dashboard': 'Overview',
  '/changes': 'Change ledger',
  '/changes/new': 'Create change',
  '/verifications': 'Verification center',
  '/demo': 'Demo infrastructure lab',
  '/extensions': 'Extension approvals',
  '/audit': 'Audit logs',
  '/intelligence': 'PutBack Intelligence',
  '/settings': 'Settings',
}

export default function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const searchRef = useRef(null)
  const title = useMemo(() => {
    if (location.pathname.startsWith('/changes/') && location.pathname !== '/changes/new') return 'Change detail'
    return titleByPath[location.pathname] || 'PutBack'
  }, [location.pathname])
  const links = [...primaryLinks, ...evidenceLinks.filter((item) => !item.leadOnly || user?.role === 'team_lead')]

  useEffect(() => {
    function onShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  function searchChanges(event) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/changes?search=${encodeURIComponent(query)}` : '/changes')
    setMobileOpen(false)
  }

  function closeMobile() {
    setMobileOpen(false)
  }

  function renderLink(item) {
    const Icon = item.icon
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
        onClick={closeMobile}
      >
        <Icon size={16} aria-hidden="true" />
        <span>{item.label}</span>
      </NavLink>
    )
  }

  return (
    <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}${mobileOpen ? ' mobile-nav-open' : ''}`}>
      {mobileOpen && <button className="mobile-sidebar-backdrop" aria-label="Close navigation" onClick={closeMobile} />}
      <aside className="app-sidebar" aria-label="Main navigation">
        <div className="sidebar-brand-row">
          <div className="sidebar-brand-word"><Brand /></div>
          <button
            type="button"
            className="icon-button sidebar-collapse"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
        <nav className="sidebar-nav">
          <p className="sidebar-section-label">Workspace</p>
          {primaryLinks.map(renderLink)}
          <p className="sidebar-section-label">Evidence & control</p>
          {links.slice(primaryLinks.length).map(renderLink)}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/settings" title={collapsed ? 'Settings' : undefined} className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobile}>
            <Settings size={16} aria-hidden="true" /><span>Settings</span>
          </NavLink>
          <a className="sidebar-link" href="https://github.com/suprajushivajji/putback-mern" target="_blank" rel="noreferrer" title={collapsed ? 'Project repository' : undefined}>
            <CircleHelp size={16} aria-hidden="true" /><span>Project repository</span>
          </a>
          <div className="sidebar-user">
            <span className="avatar" aria-hidden="true">{initials(user?.fullName)}</span>
            <span className="sidebar-user-copy">
              <strong>{user?.fullName || 'PutBack user'}</strong>
              <small>{user?.role?.replace('_', ' ') || 'engineer'}</small>
            </span>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-left">
            <button type="button" className="icon-button mobile-menu-button" aria-label={mobileOpen ? 'Close menu' : 'Open menu'} onClick={() => setMobileOpen((value) => !value)}>
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true"> / </span><strong>{title}</strong></div>
          </div>
          <div className="topbar-right">
            <form className="global-search" role="search" onSubmit={searchChanges}>
              <Search size={14} aria-hidden="true" />
              <input ref={searchRef} aria-label="Search changes" placeholder="Search changes…" value={search} onChange={(event) => setSearch(event.target.value)} />
              <kbd><Command size={10} /> K</kbd>
            </form>
            <Link to="/settings" className="topbar-user" aria-label={`Open ${user?.fullName || 'user'} settings`}>
              <span>{user?.fullName}</span>
              <span className="avatar" aria-hidden="true">{initials(user?.fullName)}</span>
            </Link>
            <Link to="/audit" className="icon-button topbar-notice" title="Open audit activity" aria-label="Open audit activity">
              <BellRing size={16} />
            </Link>
          </div>
        </header>
        <main className="app-content" id="main-content" tabIndex="-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
