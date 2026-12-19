import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCheck, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Button, Card, EmptyState, PageHeader, SeverityBadge, SimBadge, StatCard } from '../components/ui'
import { useToast } from '../components/Toast'
import RichText from '../components/RichText'
import { AlertOctagon, TriangleAlert, Clock } from 'lucide-react'
import { dateTime, num } from '../utils/format'

const STATUS_CLS = {
  active: 'bg-red-50 text-red-700',
  acknowledged: 'bg-blue-50 text-blue-700',
  resolved: 'bg-slate-100 text-slate-500',
}

export default function Alerts() {
  const [status, setStatus] = useState('open')
  const [severity, setSeverity] = useState('')
  const state = usePolling(() => api.alerts({ status: status === 'all' ? '' : status, severity }), 2500, [status, severity])
  const toast = useToast()
  const [ai, setAi] = useState({}) // alert id -> { loading, text }

  const explain = async (id) => {
    setAi((s) => ({ ...s, [id]: { loading: true } }))
    try {
      const r = await api.explainAlert(id)
      setAi((s) => ({ ...s, [id]: { text: r.explanation } }))
    } catch (e) {
      setAi((s) => ({ ...s, [id]: null }))
      toast(e.message, 'err')
    }
  }

  const act = async (id, to) => {
    try {
      await api.updateAlert(id, to)
      toast(to === 'acknowledged' ? 'Alert acknowledged' : 'Alert resolved')
      state.refresh()
    } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <PageHeader title="Alert Centre" subtitle="Alerts raised when a device's risk becomes elevated. Acknowledge to take ownership, resolve once handled.">
        <SimBadge />
      </PageHeader>
      <Async state={state}>
        {(a) => (
          <>
            <div className="mb-5 grid gap-4 sm:grid-cols-3">
              <StatCard icon={AlertOctagon} label="Critical (active)" value={a.summary.critical_active} tone="red" />
              <StatCard icon={TriangleAlert} label="Warning (active)" value={a.summary.warning_active} tone="amber" />
              <StatCard icon={Clock} label="Acknowledged" value={a.summary.acknowledged || 0} tone="blue" hint={`${a.summary.resolved || 0} resolved in total`} />
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                {[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(([v, l]) => (
                  <button key={v} onClick={() => setStatus(v)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${status === v ? 'bg-navy-900 text-white' : 'text-slate-600'}`}>{l}</button>
                ))}
              </div>
              <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                <option value="">All severities</option><option value="critical">Critical</option><option value="warning">Warning</option>
              </select>
            </div>

            {a.items.length === 0 ? (
              <Card><EmptyState icon={ShieldCheck} title={status === 'open' ? 'No open alerts' : 'No alerts to show'}
                hint="Inject a fault from the Overview page to see an alert appear here." /></Card>
            ) : (
              <div className="space-y-3">
                {a.items.map((al) => (
                  <Card key={al.id} pad={false} className={al.status === 'active' && al.severity === 'critical' ? 'border-red-300' : ''}>
                    <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeverityBadge severity={al.severity} />
                          <Link to={`/devices/${al.device_id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">{al.device_id}</Link>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLS[al.status]}`}>{al.status}</span>
                          <span className="text-xs text-slate-500">detected {dateTime(al.detected_at)} · risk {num(al.risk_score, 0)}</span>
                        </div>
                        <p className="mt-2 text-sm font-medium text-slate-800">{al.title}</p>
                        <p className="mt-1 text-sm text-slate-600"><span className="font-medium text-slate-700">Detected abnormality: </span>{al.message}</p>
                        <p className="mt-1 text-sm text-slate-600"><span className="font-medium text-slate-700">Recommended action: </span>{al.recommended_action}</p>
                        {ai[al.id]?.text && (
                          <div className="mt-3 rounded-lg bg-blue-50 p-3 text-slate-800 ring-1 ring-blue-100">
                            <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-blue-700"><Sparkles size={13} /> Gemini explanation (AI-generated, simulated data)</p>
                            <RichText text={ai[al.id].text} />
                          </div>
                        )}
                        {al.acknowledged_at && <p className="mt-1 text-xs text-slate-400">Acknowledged {dateTime(al.acknowledged_at)}{al.resolved_at ? ` · resolved ${dateTime(al.resolved_at)}` : ''}</p>}
                      </div>
                      {al.status !== 'resolved' && (
                        <div className="flex gap-2 lg:flex-col">
                          <Button size="sm" variant="secondary" icon={ai[al.id]?.loading ? Loader2 : Sparkles} disabled={ai[al.id]?.loading}
                            onClick={() => explain(al.id)}>{ai[al.id]?.loading ? 'Asking Gemini…' : 'Explain with AI'}</Button>
                          {al.status === 'active' && <Button size="sm" variant="secondary" icon={Check} onClick={() => act(al.id, 'acknowledged')}>Acknowledge</Button>}
                          <Button size="sm" variant="success" icon={CheckCheck} onClick={() => act(al.id, 'resolved')}>Resolve</Button>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </Async>
    </>
  )
}
