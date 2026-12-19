import { Link } from 'react-router-dom'
import { useState } from 'react'
import { CalendarClock, CheckCheck, Copy, Hammer, Loader2, Sparkles, Undo2 } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Button, Card, Disclaimer, PageHeader, Pill, RiskBadge, SimBadge } from '../components/ui'
import { useToast } from '../components/Toast'
import { ago } from '../utils/format'
import RichText from '../components/RichText'

const PRIO_TONE = { P1: 'red', P2: 'orange', P3: 'amber', P4: 'slate' }
const STATUS_TONE = { none: 'slate', recommended: 'amber', scheduled: 'blue', in_progress: 'indigo' }

export default function Maintenance() {
  const state = usePolling(api.maintenance, 3000)
  const toast = useToast()
  const [reports, setReports] = useState({})

  const draft = async (id) => {
    setReports((s) => ({ ...s, [id]: { loading: true } }))
    try {
      const r = await api.draftReport(id)
      setReports((s) => ({ ...s, [id]: { text: r.report } }))
    } catch (e) {
      setReports((s) => ({ ...s, [id]: null }))
      toast(e.message, 'err')
    }
  }

  const act = async (id, status, msg) => {
    try {
      await api.updateMaintenance(id, status)
      toast(msg)
      state.refresh()
    } catch (e) { toast(e.message, 'err') }
  }

  return (
    <>
      <PageHeader title="Predictive Maintenance" subtitle="Risk-based inspection recommendations, ordered by priority.">
        <SimBadge />
      </PageHeader>
      <Async state={state}>
        {(m) => (
          <>
            <Disclaimer>{m.note}</Disclaimer>
            <div className="space-y-3">
              {m.items.map((it) => (
                <Card key={it.device_id} pad={false}>
                  <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
                    <div className="lg:w-56">
                      <Link to={`/devices/${it.device_id}`} className="text-base font-semibold text-slate-900 hover:text-blue-600">{it.device_id}</Link>
                      <p className="text-xs text-slate-500">{it.location}</p>
                      <div className="mt-2"><RiskBadge level={it.risk_level} score={it.risk_score} /></div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill tone={PRIO_TONE[it.priority_code]}>{it.priority}</Pill>
                        <Pill tone={STATUS_TONE[it.maintenance_status_key]}>{it.maintenance_status}</Pill>
                        {it.anomalies_last_30 > 0 && <Pill tone="red">{it.anomalies_last_30} anomalous of last 30 readings</Pill>}
                      </div>
                      <p className="mt-2 text-sm text-slate-700"><span className="font-medium">Detected: </span>{it.detected_anomaly}</p>
                      <p className="mt-1 text-sm text-slate-600">{it.recommendation}</p>
                      {reports[it.device_id]?.text && (
                        <div className="mt-3 rounded-lg bg-blue-50 p-3 text-slate-800 ring-1 ring-blue-100">
                          <div className="mb-1 flex items-center justify-between">
                            <p className="flex items-center gap-1 text-xs font-semibold text-blue-700"><Sparkles size={13} /> Gemini draft (review before sending)</p>
                            <button className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                              onClick={() => { navigator.clipboard?.writeText(reports[it.device_id].text); toast('Report copied') }}><Copy size={12} /> Copy</button>
                          </div>
                          <RichText text={reports[it.device_id].text} />
                        </div>
                      )}
                      {it.last_inspection && <p className="mt-1 text-xs text-slate-400">Last inspection logged {ago(it.last_inspection)}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 lg:w-48 lg:flex-col">
                      <Button size="sm" variant="secondary" icon={reports[it.device_id]?.loading ? Loader2 : Sparkles} disabled={reports[it.device_id]?.loading}
                        onClick={() => draft(it.device_id)}>{reports[it.device_id]?.loading ? 'Drafting…' : 'Draft report (AI)'}</Button>
                      {it.maintenance_status_key !== 'scheduled' && it.maintenance_status_key !== 'in_progress' && (
                        <Button size="sm" variant="secondary" icon={CalendarClock} onClick={() => act(it.device_id, 'scheduled', `Inspection scheduled for ${it.device_id}`)}>Schedule</Button>
                      )}
                      {it.maintenance_status_key === 'scheduled' && (
                        <Button size="sm" variant="secondary" icon={Hammer} onClick={() => act(it.device_id, 'in_progress', `${it.device_id}: inspection started`)}>Start inspection</Button>
                      )}
                      {(it.maintenance_status_key === 'scheduled' || it.maintenance_status_key === 'in_progress') && (
                        <>
                          <Button size="sm" variant="success" icon={CheckCheck} onClick={() => act(it.device_id, 'completed', `${it.device_id}: inspection completed`)}>Mark completed</Button>
                          <Button size="sm" variant="ghost" icon={Undo2} onClick={() => act(it.device_id, 'clear', 'Maintenance status reset')}>Cancel</Button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </Async>
    </>
  )
}
