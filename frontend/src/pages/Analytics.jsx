import { useState } from 'react'
import { Download } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Button, Card, PageHeader, SimBadge, StatCard } from '../components/ui'
import { BatteryCharging, ScanSearch, Percent, Bell } from 'lucide-react'
import BarCompare from '../charts/BarCompare'
import RiskDonut from '../charts/RiskDonut'
import TrendChart from '../charts/TrendChart'
import { COLORS, downloadCsv, hourLabel, num } from '../utils/format'

export default function Analytics() {
  const [hours, setHours] = useState(24)
  const state = usePolling(() => api.analytics(hours), 5000, [hours])

  const exportCsv = (a) =>
    downloadCsv(`gridsense-report-${hours}h.csv`, a.by_device.map((d) => ({
      device_id: d.device_id, location: d.location, energy_kwh: d.energy_kwh, avg_power_kw: d.avg_power_kw,
      peak_power_kw: d.peak_power_kw, avg_voltage_v: d.avg_voltage, avg_temperature_c: d.avg_temp,
      anomalous_readings: d.anomalies, readings: d.readings, data_source: a.data_source,
    })))

  return (
    <>
      <PageHeader title="Analytics & Reports" subtitle="Energy performance, anomaly activity and risk distribution.">
        <SimBadge />
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
          <option value={6}>Last 6 hours</option><option value={12}>Last 12 hours</option><option value={24}>Last 24 hours</option>
        </select>
        <Button variant="secondary" icon={Download} disabled={!state.data} onClick={() => exportCsv(state.data)}>Export CSV report</Button>
      </PageHeader>
      <Async state={state}>
        {(a) => {
          const hourly = a.hourly.map((h) => ({ ...h, label: hourLabel(h.hour) }))
          return (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={BatteryCharging} label="Total energy" value={num(a.totals.energy_kwh, 0)} unit="kWh" tone="cyan" />
                <StatCard icon={ScanSearch} label="Anomalous readings" value={a.totals.anomalies} tone="red" hint={`of ${a.totals.readings.toLocaleString()} readings`} />
                <StatCard icon={Percent} label="Anomaly rate" value={num(a.totals.anomaly_rate_pct, 2)} unit="%" tone="amber" />
                <StatCard icon={Bell} label="Alerts raised" value={a.totals.alerts_critical + a.totals.alerts_warning} tone="blue"
                  hint={`${a.totals.alerts_critical} critical · ${a.totals.alerts_warning} warning`} />
              </div>

              <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2" title="Energy by device" subtitle="kWh in the selected period">
                  <BarCompare data={a.by_device} xKey="device_id" yKey="energy_kwh" name="Energy" unit="kWh" color={COLORS.energy} />
                </Card>
                <Card title="Current risk distribution" subtitle="Devices per risk level">
                  <RiskDonut data={a.risk_distribution} />
                </Card>
              </div>

              <div className="mt-5 grid gap-5 xl:grid-cols-2">
                <Card title="Hourly energy consumption" subtitle="kWh per hour">
                  <TrendChart data={hourly} series={[{ key: 'energy_kwh', name: 'Energy', color: COLORS.energy }]} unit="kWh" area height={230} />
                </Card>
                <Card title="Hourly anomalous readings" subtitle="Flagged by the ML model">
                  <BarCompare data={hourly} xKey="label" yKey="anomalies" name="Flagged readings" color="#dc2626" height={230} />
                </Card>
              </div>

              <Card className="mt-5" title="Device report" subtitle={`Data source: ${a.data_source}`} pad={false}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      {['Device', 'Location', 'Energy (kWh)', 'Avg power (kW)', 'Peak (kW)', 'Avg voltage (V)', 'Avg temp (°C)', 'Flagged'].map((h, i) => (
                        <th key={h} className={`px-4 py-2.5 font-medium ${i > 1 ? 'text-right' : ''}`}>{h}</th>))}
                    </tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {a.by_device.map((d) => (
                        <tr key={d.device_id}>
                          <td className="px-4 py-2.5 font-semibold">{d.device_id}</td><td className="px-4 py-2.5 text-slate-600">{d.location}</td>
                          {[d.energy_kwh, d.avg_power_kw, d.peak_power_kw, d.avg_voltage, d.avg_temp, d.anomalies].map((v, i) => (
                            <td key={i} className="tabular px-4 py-2.5 text-right">{num(v, i === 5 ? 0 : 1)}</td>))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )
        }}
      </Async>
    </>
  )
}
