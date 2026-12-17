import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Filter, Plus, Search, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { listChanges, listServices } from '../api/operations'
import { apiError, formatDate, timeUntil } from '../lib/format'
import { RiskBadge, StatusBadge } from '../components/ui/StatusBadge'

const initialFilters = { search: '', status: '', riskLevel: '', target: '', environment: '', sortBy: 'requestedAt', sortOrder: 'desc' }

export default function ChangeLedgerPage() {
  const [query, setQuery] = useSearchParams()
  const [filters, setFilters] = useState({ ...initialFilters, search: query.get('search') || '' })
  const [appliedFilters, setAppliedFilters] = useState({ ...initialFilters, search: query.get('search') || '' })
  const [items, setItems] = useState([])
  const [services, setServices] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (nextPage = 1) => {
    setLoading(true)
    setError('')
    try {
      const { items: changes, meta: pagination } = await listChanges({
        ...appliedFilters,
        page: nextPage,
        limit: 20,
      })
      setItems(changes)
      setMeta(pagination)
      setPage(nextPage)
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to load changes.'))
    } finally {
      setLoading(false)
    }
  }, [appliedFilters])

  useEffect(() => {
    listServices().then(setServices).catch((requestError) => setError(apiError(requestError, 'Unable to load infrastructure services.')))
  }, [])
  useEffect(() => { load(1) }, [load])
  const urlSearch = query.get('search') || ''
  useEffect(() => {
    setFilters((current) => ({ ...current, search: urlSearch }))
    setAppliedFilters((current) => ({ ...current, search: urlSearch }))
  }, [urlSearch])

  function updateFilter(event) {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function applyFilters(event) {
    event.preventDefault()
    const searchValue = filters.search.trim()
    setQuery(searchValue ? { search: searchValue } : {})
    setAppliedFilters(filters)
  }

  async function clearFilters() {
    setFilters(initialFilters)
    setAppliedFilters(initialFilters)
    setQuery({})
    setPage(1)
    setError('')
  }

  return (
    <div>
      <div className="page-heading">
        <div><span className="eyebrow">Operational record</span><h1>Change ledger</h1><p>Search and filter temporary changes across the services visible to your role.</p></div>
        <Link className="button button-primary" to="/changes/new"><Plus size={14} /> Create change</Link>
      </div>

      <form className="panel ledger-panel" onSubmit={applyFilters}>
        <div className="panel-body">
          <div className="toolbar">
            <label className="toolbar-search">
              <span className="sr-only">Search changes</span><Search size={14} aria-hidden="true" />
              <input className="input" name="search" value={filters.search} onChange={updateFilter} placeholder="Search title, description or service…" />
            </label>
            <select className="select" aria-label="Filter by status" name="status" value={filters.status} onChange={updateFilter}>
              <option value="">All statuses</option>
              {['pending', 'active', 'overdue', 'closed_verified', 'closed_unverified'].map((status) => <option value={status} key={status}>{status.replaceAll('_', ' ')}</option>)}
            </select>
            <select className="select" aria-label="Filter by risk" name="riskLevel" value={filters.riskLevel} onChange={updateFilter}>
              <option value="">All risk levels</option>{['low', 'medium', 'high', 'critical'].map((risk) => <option value={risk} key={risk}>{risk}</option>)}
            </select>
            <select className="select" aria-label="Filter by service" name="target" value={filters.target} onChange={updateFilter}>
              <option value="">All services</option>{services.map((service) => <option value={service.key} key={service.key}>{service.name}</option>)}
            </select>
            <select className="select" aria-label="Filter by environment" name="environment" value={filters.environment} onChange={updateFilter}>
              <option value="">All environments</option>{['production', 'staging', 'development'].map((environment) => <option value={environment} key={environment}>{environment}</option>)}
            </select>
            <select className="select" aria-label="Sort changes" name="sortBy" value={filters.sortBy} onChange={updateFilter}>
              <option value="requestedAt">Requested date</option><option value="expiresAt">Expiry</option><option value="title">Title</option><option value="status">Status</option><option value="riskLevel">Risk</option>
            </select>
            <select className="select" aria-label="Sort direction" name="sortOrder" value={filters.sortOrder} onChange={updateFilter}>
              <option value="desc">Newest first</option><option value="asc">Oldest first</option>
            </select>
            <button type="submit" className="button button-secondary"><Filter size={14} /> Apply</button>
            <button type="button" className="button button-quiet button-small" onClick={clearFilters}><X size={13} /> Clear</button>
          </div>
          {error && <div className="inline-alert" role="alert">{error}<button type="button" className="button button-quiet button-small" onClick={() => load(page)}>Retry</button></div>}
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Change</th><th>Service / environment</th><th>Risk</th><th>Owner</th><th>Expiry</th><th>Status</th><th><span className="sr-only">Open details</span></th></tr></thead>
            <tbody>
              {loading ? Array.from({ length: 5 }, (_, index) => <tr key={index}><td colSpan="7"><div className="skeleton" /></td></tr>) : items.map((item) => {
                const service = services.find((candidate) => candidate.key === item.target)
                return (
                  <tr key={item._id}>
                    <td><Link className="table-primary table-link" to={`/changes/${item._id}`}>{item.title}</Link><span className="table-secondary mono">{item._id}</span></td>
                    <td><span className="table-primary">{service?.name || item.target}</span><span className="table-secondary">{service?.environment || '—'}</span></td>
                    <td><RiskBadge risk={item.riskLevel} /></td>
                    <td>{item.owner?.fullName || '—'}</td>
                    <td><span className="table-mono">{formatDate(item.expiresAt, { dateStyle: 'medium' })}</span><span className="table-secondary">{timeUntil(item.expiresAt)}</span></td>
                    <td><StatusBadge status={item.status} /></td>
                    <td><Link className="button button-secondary button-small" to={`/changes/${item._id}`}>Open <ChevronRight size={12} /></Link></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!loading && !items.length && <div className="empty-state"><Search size={19} /><strong>No changes match these filters</strong><span>Adjust the filters or create a new temporary change.</span><button type="button" className="button button-secondary button-small" onClick={clearFilters}>Clear filters</button></div>}
        </div>
        <footer className="pagination">
          <span>{meta.total} change records in your scope</span>
          <div className="pagination-actions">
            <button type="button" className="icon-button" disabled={loading || page <= 1} aria-label="Previous page" onClick={() => load(page - 1)}><ChevronLeft size={16} /></button>
            <span className="page-number">{meta.page || page} / {Math.max(1, meta.totalPages)}</span>
            <button type="button" className="icon-button" disabled={loading || page >= meta.totalPages} aria-label="Next page" onClick={() => load(page + 1)}><ChevronRight size={16} /></button>
          </div>
        </footer>
      </form>
    </div>
  )
}
