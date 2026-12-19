import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Wrench } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Card, EmptyState, HealthBadge, PageHeader, Pill, RiskBadge, RiskBar, SeverityBadge, SimBadge } from '../components/ui'
import SimulatorPanel from '../components/SimulatorPanel'
import TrendChart from '../charts/TrendChart'
import { COLORS, RISK, dateTime, num, time } from '../utils/format'

export default function DeviceDetail() {
  const { deviceId } = useParams()
  const state = usePolling(() => api.device(deviceId), 2500, [deviceId])

  return (
    <>
      <Link to="/devices" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> All devices
      </Link>
      <Async state={state}>
        {(d) => {
          const dev = d.device
          const rows = d.history.map((r) => ({ ...r, label: time(r.ts) }))
          const ex = d.anomaly_explanation
          return (
            <>
              <PageHeader title={`${dev.device_id} - ${dev.name}`} subtitle={`${dev.location} · last update ${dateTime(dev.last_seen)}`}>
                <SimBadge /><HealthBadge status={dev.health_status} /><RiskBadge level={dev.risk_level} score={dev.risk_score} />
              </PageHeader>

              <div className="grid gap-5 xl:grid-cols-3">
                <div className="space-y-5 xl:col-span-2">
                  <Card title="Sensor trends" subtitle="Last 120 readings">
                    <div className="grid gap-6 lg:grid-cols-2">
                      <TrendChart data={rows} series={[{ key: 'voltage', name: 'Voltage', color: COLORS.voltage }]} unit="V" height={170} legend={false} />
                      <TrendChart data={rows} series={[{ key: 'current', name: 'Current', color: COLORS.current }]} unit="A" height={170} legend={false} />
                      <TrendChart data={rows} series={[{ key: 'temperature', name: 'Temperature', color: COLORS.temperature }]} unit="°C" height={170} legend={false} />
                      <TrendChart data={rows} series={[{ key: 'risk_score', name: 'Risk score', color: '#dc2626' }]} height={170} legend={false} yDomain={[0, 100]} />
                    </div>
                  </Card>

                  <Card title="Why is this score what it is?" subtitle="Risk score breakdown for the latest reading">
                    <div className="space-y-3">
                      {d.risk_factors.filter((f) => f.points > 0 || f.key !== 'breach').map((f) => (
                        <div key={f.key}>
                          <div className="flex justify-between text-sm">
                            <span className="font-medium text-slate-700">{f.factor}</span>
                            <span className="tabular text-slate-500">{num(f.points, 1)}{f.max_points ? ` / ${f.max_points}` : ''} pts</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full" style={{ width: `${f.max_points ? (f.points / f.max_points) * 100 : 100}%`, background: RISK[dev.risk_level].bar }} />
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">{f.detail}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-xs text-slate-500">Thresholds are demonstration values, not certified safety limits. The displayed score also decays gradually after readings return to normal.</p>
                  </Card>
                </div>

                <div className="space-y-5">
                  <Card title="Latest reading">
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      {[['Voltage', num(dev.voltage, 1), 'V'], ['Current', num(dev.current, 1), 'A'],
                        ['Temperature', num(dev.temperature, 1), '°C'], ['Consumption', num(dev.power_kw, 1), 'kW']].map(([k, v, u]) => (
                        <div key={k} className="rounded-lg bg-slate-50 p-3">
                          <dt className="text-xs text-slate-500">{k}</dt>
                          <dd className="tabular text-lg font-semibold text-slate-900">{v} <span className="text-xs font-normal text-slate-400">{u}</span></dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-3 text-xs text-slate-500">Operating status: <strong className="text-slate-700">{dev.operating_status}</strong></p>
                  </Card>

                  <Card title="Anomaly explanation" subtitle={`Isolation Forest score ${num(ex.score, 3)}`}>
                    <p className={`text-sm font-medium ${ex.is_anomaly ? 'text-red-600' : 'text-green-600'}`}>
                      {ex.is_anomaly ? 'Flagged as unusual' : 'Within normal operating pattern'}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{ex.reason}</p>
                    {ex.affected_sensors.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {ex.affected_sensors.map((a) => (
                          <li key={a.sensor} className="flex items-center justify-between rounded-md bg-red-50 px-3 py-1.5 text-xs">
                            <span className="font-medium text-red-800">{a.label}</span>
                            <span className="tabular text-red-700">{a.value} {a.unit} ({a.z_score > 0 ? '+' : ''}{a.z_score}σ)</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>

                  <Card title="Maintenance recommendation" action={<Wrench size={16} className="text-slate-400" />}>
                    <div className="flex flex-wrap gap-2"><Pill tone={d.maintenance.priority_code === 'P1' ? 'red' : d.maintenance.priority_code === 'P2' ? 'orange' : 'slate'}>{d.maintenance.priority}</Pill>
                      <Pill tone="blue">{d.maintenance.maintenance_status}</Pill></div>
                    <p className="mt-2 text-sm text-slate-600">{d.maintenance.recommendation}</p>
                    <RiskBar score={dev.risk_score} level={dev.risk_level} className="mt-3" />
                  </Card>
                  <SimulatorPanel deviceId={dev.device_id} compact onChange={state.refresh} />
                </div>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <Card title="Recent alerts" pad={false}>
                  {d.alerts.length ? (
                    <ul className="divide-y divide-slate-100">
                      {d.alerts.map((a) => (
                        <li key={a.id} className="px-5 py-3 text-sm">
                          <div className="flex items-center gap-2"><SeverityBadge severity={a.severity} /><span className="text-xs text-slate-500">{dateTime(a.detected_at)} · {a.status}</span></div>
                          <p className="mt-1 text-slate-700">{a.title}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyState title="No alerts for this device" />}
                </Card>
                <Card title="Recent anomalous readings" pad={false}>
                  {d.recent_anomalies.length ? (
                    <ul className="divide-y divide-slate-100">
                      {d.recent_anomalies.map((a) => (
                        <li key={a.id} className="px-5 py-3 text-sm">
                          <span className="text-xs text-slate-500">{dateTime(a.ts)} · score {num(a.anomaly_score, 3)}</span>
                          <p className="mt-0.5 text-slate-700">{a.reason}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyState title="No anomalous readings recorded" />}
                </Card>
              </div>
            </>
          )
        }}
      </Async>
    </>
  )
}
