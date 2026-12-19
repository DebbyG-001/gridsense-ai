import { useNavigate } from 'react-router-dom'
import {
  Activity, AlertOctagon, CheckCircle2, Cpu, Gauge, Thermometer, TriangleAlert, Zap, BatteryCharging,
} from 'lucide-react'
import { useOverview } from '../hooks/useOverview'
import { usePolling } from '../hooks/usePolling'
import { api } from '../services/api'
import { Async, Card, PageHeader, RiskBadge, RiskBar, SimBadge, StatCard } from '../components/ui'
import DeviceTable from '../components/DeviceTable'
import SimulatorPanel from '../components/SimulatorPanel'
import TrendChart from '../charts/TrendChart'
import { COLORS, hourLabel, num } from '../utils/format'

export default function Overview() {
  const overview = useOverview()
  const latest = usePolling(api.latest, 2000)
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title="Overview" subtitle="Fleet health, energy performance and live sensor readings at a glance.">
        <SimBadge />
      </PageHeader>

      <Async state={overview}>
        {(o) => {
          const trend = o.trend_24h.map((t) => ({ ...t, label: hourLabel(t.hour) }))
          return (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={Cpu} label="Monitored devices" value={o.total_devices} tone="blue" hint="Transformers" onClick={() => navigate('/devices')} />
                <StatCard icon={CheckCircle2} label="Healthy" value={o.healthy_devices} tone="green" hint="Low risk" />
                <StatCard icon={TriangleAlert} label="Need attention" value={o.attention_devices} tone="amber" hint="Medium / high risk" />
                <StatCard icon={AlertOctagon} label="Critical alerts" value={o.active_critical_alerts} tone="red"
                  hint={`${o.active_warning_alerts} warning alert${o.active_warning_alerts === 1 ? '' : 's'} open`} onClick={() => navigate('/alerts')} />
                <StatCard icon={Zap} label="Average voltage" value={num(o.avg_voltage, 1)} unit="V" tone="indigo" />
                <StatCard icon={Thermometer} label="Average temperature" value={num(o.avg_temperature, 1)} unit="°C" tone="orange" />
                <StatCard icon={BatteryCharging} label="Energy (last 24 h)" value={num(o.energy_kwh_24h, 0)} unit="kWh" tone="cyan" />
                <StatCard icon={Gauge} label="Current load" value={num(o.current_power_kw, 0)} unit="kW" tone="slate" hint={`${o.anomalies_24h} anomalous readings in 24 h`} />
              </div>

              <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2" title="Energy consumption" subtitle="kWh per hour, all devices (last 24 h)">
                  <TrendChart data={trend} series={[{ key: 'energy_kwh', name: 'Energy', color: COLORS.energy }]} unit="kWh" area height={230} />
                </Card>
                <Card title="Highest-risk devices" subtitle="Click a device for details" pad={false}>
                  <ul className="divide-y divide-slate-100">
                    {o.top_risk_devices.map((d) => (
                      <li key={d.device_id}>
                        <button onClick={() => navigate(`/devices/${d.device_id}`)} className="block w-full px-5 py-3 text-left hover:bg-slate-50">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-slate-900">{d.device_id}
                              <span className="ml-2 text-xs font-normal text-slate-500">{d.location}</span></span>
                            <RiskBadge level={d.risk_level} score={d.risk_score} />
                          </div>
                          <RiskBar score={d.risk_score} level={d.risk_level} className="mt-2" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>

              <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2" title="Voltage & temperature trend" subtitle="Fleet averages per hour (last 24 h)">
                  <TrendChart data={trend} height={230}
                    series={[
                      { key: 'avg_voltage', name: 'Voltage (V)', color: COLORS.voltage },
                      { key: 'avg_temperature', name: 'Temperature (°C)', color: COLORS.temperature },
                    ]} />
                </Card>
                <SimulatorPanel compact onChange={() => { overview.refresh(); latest.refresh() }} />
              </div>
            </>
          )
        }}
      </Async>

      <Card className="mt-5" title="Live sensor readings" subtitle="Updates every 2 seconds"
        action={<span className="flex items-center gap-1.5 text-xs text-slate-500"><Activity size={14} /> auto-refresh</span>} pad={false}>
        <Async state={latest}>{(l) => <DeviceTable items={l.items} />}</Async>
      </Card>
    </>
  )
}
