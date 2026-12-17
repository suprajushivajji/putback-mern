import { useState } from 'react'
import { BrainCircuit, LoaderCircle, RotateCw, Sparkles } from 'lucide-react'
import { requestAIAnalysis } from '../api/operations'
import { apiError, formatDate } from '../lib/format'
import { RiskBadge } from './ui/StatusBadge'

const analysisOptions = {
  risk_analysis: { label: 'Assess risk', endpoint: 'risk-analysis' },
  rollback_plan: { label: 'Suggest rollback', endpoint: 'rollback-plan' },
  verification_recommendation: { label: 'Recommend verification', endpoint: 'verification-recommendation' },
  overdue_analysis: { label: 'Analyze overdue impact', endpoint: 'overdue-analysis' },
  change_summary: { label: 'Summarize history', endpoint: 'change-summary' },
}

const fieldLabels = {
  explanation: 'Assessment',
  summary: 'Summary',
  impactAssessment: 'Potential impact',
  rationale: 'Why this check',
  precautions: 'Precautions',
  rollbackInstructions: 'Suggested rollback steps',
  remediationActions: 'Recommended next steps',
  verificationSteps: 'Suggested verification steps',
  keyEvents: 'History highlights',
  outstandingRisks: 'Open considerations',
}

const fallbackLabels = {
  missing_api_key: 'OpenRouter is not configured',
  paid_model_not_allowed: 'Only the configured free model is permitted',
  invalid_provider_url: 'OpenRouter configuration is invalid',
  user_daily_limit_reached: 'Your daily AI request limit has been reached',
  global_daily_limit_reached: 'The application daily AI limit has been reached',
  provider_quota_exceeded: 'OpenRouter free quota is unavailable',
  provider_rate_limited: 'OpenRouter is rate limiting requests',
  model_unavailable: 'The configured free model is unavailable',
  invalid_response: 'The provider response did not match the required format',
  timeout: 'The provider request timed out',
  network_error: 'OpenRouter could not be reached',
  provider_error: 'OpenRouter returned an error',
}

function AnalysisContent({ result }) {
  const arrays = ['precautions', 'rollbackInstructions', 'remediationActions', 'verificationSteps', 'keyEvents', 'outstandingRisks']
  const paragraphs = ['explanation', 'summary', 'impactAssessment', 'rationale']

  return (
    <div className="ai-result-content">
      {(result.riskLevel || result.impactLevel) && (
        <div className="ai-result-risk">
          <span>{result.riskLevel ? 'Risk level' : 'Impact level'}</span>
          <RiskBadge risk={result.riskLevel || result.impactLevel} />
        </div>
      )}
      {result.suggestedVerificationType && (
        <div className="ai-result-verification">
          <span>Suggested condition</span>
          <code>{result.suggestedVerificationType}</code>
        </div>
      )}
      {paragraphs.filter((field) => result[field]).map((field) => (
        <div className="ai-result-section" key={field}>
          <strong>{fieldLabels[field]}</strong>
          <p>{result[field]}</p>
        </div>
      ))}
      {arrays.filter((field) => Array.isArray(result[field]) && result[field].length > 0).map((field) => (
        <div className="ai-result-section" key={field}>
          <strong>{fieldLabels[field]}</strong>
          <ul>{result[field].map((item, index) => <li key={`${field}-${index}`}>{item}</li>)}</ul>
        </div>
      ))}
    </div>
  )
}

export default function AIAnalysisActions({
  changeId,
  draft,
  analyses = ['risk_analysis', 'rollback_plan', 'verification_recommendation', 'change_summary'],
  title = 'PutBack Intelligence',
  description = 'Optional recommendations only. These do not modify infrastructure or determine verification success.',
  disabled = false,
  compact = false,
}) {
  const [result, setResult] = useState(null)
  const [loadingType, setLoadingType] = useState('')
  const [retryType, setRetryType] = useState('')
  const [error, setError] = useState('')

  async function run(type) {
    setLoadingType(type)
    setRetryType(type)
    setError('')
    try {
      setResult(await requestAIAnalysis(analysisOptions[type].endpoint, draft ? { draft } : { changeId }))
    } catch (requestError) {
      setError(apiError(requestError, 'Unable to request recommendations.'))
    } finally {
      setLoadingType('')
    }
  }

  return (
    <section className={compact ? 'ai-actions-compact' : 'panel ai-assist-panel'}>
      {!compact && (
        <header className="panel-header">
          <div><h2><BrainCircuit size={16} /> {title}</h2><p>{description}</p></div>
          <Sparkles size={16} className="muted" aria-hidden="true" />
        </header>
      )}
      <div className={compact ? 'ai-compact-body' : 'panel-body'}>
        <div className="ai-action-row">
          {analyses.map((type) => (
            <button
              className="button button-secondary button-small"
              type="button"
              key={type}
              onClick={() => run(type)}
              disabled={disabled || Boolean(loadingType)}
            >
              {loadingType === type ? <><LoaderCircle size={13} className="spin" /> Working…</> : analysisOptions[type].label}
            </button>
          ))}
        </div>
        {error && (
          <div className="inline-alert" role="alert">
            <span>{error}</span>
            <button type="button" className="button button-quiet button-small" onClick={() => run(retryType)}>
              <RotateCw size={13} /> Retry
            </button>
          </div>
        )}
        {result && (
          <div className="ai-result-card" aria-live="polite">
            <div className="ai-result-header">
              <span className={`ai-source-badge ${result.source === 'openrouter_ai' ? 'source-openrouter' : 'source-rules'}`}>
                {result.source === 'openrouter_ai' ? 'OpenRouter AI' : 'Rule-based recommendation'}
              </span>
              {result.modelUsed && <span className="mono ai-model-label">{result.modelUsed}</span>}
              {result.cached && <span className="ai-cache-label">Cached · 24h</span>}
              <time className="ai-result-time">{formatDate(result.createdAt, { dateStyle: 'short', timeStyle: 'short' })}</time>
            </div>
            {result.fallbackReason && <p className="ai-fallback-note">{fallbackLabels[result.fallbackReason] || 'Showing deterministic fallback guidance.'}</p>}
            <AnalysisContent result={result} />
            <p className="ai-advisory-note">Recommendation only. PutBack’s verification engine remains the sole source of verification results.</p>
          </div>
        )}
      </div>
    </section>
  )
}
