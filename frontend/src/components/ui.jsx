import { AlertTriangle, Inbox, Loader2, FlaskConical } from 'lucide-react'
import { RISK } from '../utils/format'

export function Card({ title, subtitle, action, children, className = '', pad = true }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

const TONES = {
  blue: 'bg-blue-50 text-blue-600',
  cyan: 'bg-cyan-50 text-cyan-600',
  green: 'bg-green-50 text-green-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  slate: 'bg-slate-100 text-slate-600',
  indigo: 'bg-indigo-50 text-indigo-600',
  orange: 'bg-orange-50 text-orange-600',
}

export function StatCard({ icon: Icon, label, value, unit, tone = 'blue', hint, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className={`flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm ${
        onClick ? 'transition hover:border-blue-300 hover:shadow' : ''
      }`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
        <Icon size={22} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
        <span className="tabular flex items-baseline gap-1 text-2xl font-semibold text-slate-900">
          {value}
          {unit && <span className="text-sm font-normal text-slate-500">{unit}</span>}
        </span>
        {hint && <span className="block truncate text-xs text-slate-500">{hint}</span>}
      </span>
    </Tag>
  )
}

export function RiskBadge({ level, score }) {
  const r = RISK[level] || RISK.LOW
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${r.cls}`}>
      {level}
      {score !== undefined && <span className="tabular font-normal opacity-80">· {Math.round(score)}</span>}
    </span>
  )
}

const HEALTH = {
  Healthy: 'bg-green-100 text-green-700 ring-green-200',
  Warning: 'bg-amber-100 text-amber-800 ring-amber-200',
  Critical: 'bg-red-100 text-red-700 ring-red-200',
}
export function HealthBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${HEALTH[status] || HEALTH.Healthy}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'Critical' ? 'bg-red-500' : status === 'Warning' ? 'bg-amber-500' : 'bg-green-500'}`} />
      {status}
    </span>
  )
}

export function SeverityBadge({ severity }) {
  const crit = severity === 'critical'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ring-inset ${
      crit ? 'bg-red-100 text-red-700 ring-red-200' : 'bg-amber-100 text-amber-800 ring-amber-200'}`}>
      {severity}
    </span>
  )
}

export function Pill({ children, tone = 'slate' }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
}

export function SimBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-700 ${className}`}
      title="All sensor readings in this demo are simulated">
      <FlaskConical size={12} /> Simulated data
    </span>
  )
}

export function Button({ children, onClick, variant = 'primary', size = 'md', disabled, icon: Icon, className = '', title }) {
  const v = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300',
    secondary: 'bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:text-slate-400',
    danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
    warning: 'bg-amber-500 text-white hover:bg-amber-600 disabled:bg-amber-300',
    success: 'bg-green-600 text-white hover:bg-green-700 disabled:bg-green-300',
    ghost: 'text-slate-600 hover:bg-slate-100',
  }[variant]
  const s = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm'
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed ${v} ${s} ${className}`}>
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <Loader2 className="animate-spin" size={18} /> {label}
    </div>
  )
}

export function EmptyState({ title = 'Nothing here yet', hint, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Icon size={32} className="text-slate-300" />
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {hint && <p className="max-w-sm text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center">
      <AlertTriangle className="text-red-500" />
      <p className="max-w-md text-sm text-red-700">{message}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

/** Shows loading / error / empty / content for a usePolling result. */
export function Async({ state, children, empty }) {
  if (state.loading && !state.data) return <Loading />
  if (state.error && !state.data) return <ErrorState message={state.error} onRetry={state.refresh} />
  if (empty && empty(state.data)) return null
  return (
    <>
      {state.error && (
        <div className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
          Connection problem - showing the last data received. ({state.error})
        </div>
      )}
      {children(state.data)}
    </>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 max-w-3xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function Disclaimer({ children }) {
  return (
    <div className="mb-5 flex gap-2 rounded-lg bg-blue-50 px-4 py-2.5 text-xs leading-relaxed text-blue-900 ring-1 ring-blue-100">
      <span className="font-semibold">Note:</span>
      <span>{children}</span>
    </div>
  )
}

export function RiskBar({ score, level, className = '' }) {
  const color = (RISK[level] || RISK.LOW).bar
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, score)}%`, background: color }} />
    </div>
  )
}
