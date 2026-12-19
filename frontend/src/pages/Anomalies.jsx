import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Card, Disclaimer, EmptyState, PageHeader, Pill, SimBadge } from '../components/ui'
import AnomalyScatter from '../charts/AnomalyScatter'
import BarCompare from '../charts/BarCompare'
import { dateTime, num } from '../utils/format'

export default function Anomalies() {
  const [deviceId, setDeviceId] = useState('')
  const [hours, setHours] = useState(24)
  const state = usePolling(() => api.anomalies({ device_id: deviceId, hours, limit: 150 }), 3000, [deviceId, hours])
  const devices = usePolling(api.devices, 10000)

  return (
    <>
      <PageHeader title="Anomaly Detection"
        subtitle="An Isolation Forest model, trained on healthy readings, flags unusual voltage / current / temperature patterns and explains which sensors differ.">
        <SimBadge />
        <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value="">All devices</option>
          {(devices.data?.items || []).map((d) => <option key={d.device_id}>{d.device_id}</option>)}
        </select>
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value={1}>Last hour</option><option value={6}>Last 6 hours</option><option value={24}>Last 24 hours</option>
        </select>
      </PageHeader>

      <Disclaimer>
        Anomaly detection highlights readings that differ from learned normal behaviour. It does not guarantee or forecast equipment failure.
        A flagged reading is a prompt for a human to look, not proof of a fault.
      </Disclaimer>

      <Async state={state}>
        {(a) => (
          <>
            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2" title="Temperature vs current - recent readings"
                subtitle="Each dot is a reading. Red dots were flagged by the model.">
                <AnomalyScatter points={a.scatter} />
              </Card>
              <div className="space-y-5">
                <Card title="Model">
                  <dl className="space-y-2 text-sm">
                    {[
                      ['Algorithm', a.model.algorithm],
                      ['Trees', a.model.n_estimators],
                      ['Training data', a.model.training_data],
                      ['Training samples', a.model.training_samples?.toLocaleString()],
                      ['Features', a.model.features?.join(', ')],
                      ['Flag threshold', `score ≥ ${a.model.score_threshold} (p${a.model.threshold_percentile})`],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-800">{v}</dd></div>
                    ))}
                  </dl>
                </Card>
                <Card title="Flagged readings by device">
                  {a.by_device.length ? (
                    <BarCompare data={a.by_device} xKey="device_id" yKey="anomalies" name="Flagged readings" color="#dc2626" height={150} />
                  ) : <EmptyState title="No anomalies in this period" />}
                </Card>
              </div>
            </div>

            <Card className="mt-5" title="Flagged readings" subtitle={`${a.count} shown, newest first`} pad={false}>
              {a.items.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-4 py-2.5 font-medium">Time</th><th className="px-3 py-2.5 font-medium">Device</th>
                        <th className="px-3 py-2.5 font-medium">Anomaly score</th><th className="px-3 py-2.5 font-medium">Affected sensors</th>
                        <th className="px-3 py-2.5 font-medium">Possible reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {a.items.map((r) => (
                        <tr key={r.id} className="align-top">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{dateTime(r.ts)}</td>
                          <td className="px-3 py-3 font-semibold"><Link className="text-blue-600 hover:underline" to={`/devices/${r.device_id}`}>{r.device_id}</Link></td>
                          <td className="tabular px-3 py-3">{num(r.anomaly_score, 3)}</td>
                          <td className="px-3 py-3"><div className="flex flex-wrap gap-1">
                            {r.affected_sensors.length
                              ? r.affected_sensors.map((s) => <Pill key={s.sensor} tone="red">{s.label} {s.direction === 'high' ? '↑' : '↓'}</Pill>)
                              : <Pill>combination</Pill>}
                          </div></td>
                          <td className="px-3 py-3 text-slate-600">{r.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState title="No anomalies flagged" hint="Use the demo controls on the Overview or Live Monitoring page to inject one." />}
            </Card>
          </>
        )}
      </Async>
    </>
  )
}
