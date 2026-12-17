import { Link } from 'react-router-dom'

export default function Brand({ compact = false, light = false }) {
  return (
    <Link className={`brand-link${compact ? ' brand-link-compact' : ''}`} to="/" aria-label="PutBack home">
      <img
        className="brand-mark"
        src="/putback-mark.svg"
        alt=""
        width="36"
        height="36"
      />
      {!compact && <span className={light ? 'brand-word brand-word-light' : 'brand-word'}>PutBack</span>}
    </Link>
  )
}
