import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand'

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <Brand />
      <span className="eyebrow">404 · Route not found</span>
      <h1>This path is outside the change record.</h1>
      <p>Return to the product home page or continue to your authenticated workspace.</p>
      <div className="hero-actions"><Link className="button button-primary" to="/">PutBack home</Link><Link className="button button-secondary" to="/dashboard"><ArrowLeft size={14} /> Overview</Link></div>
    </main>
  )
}
