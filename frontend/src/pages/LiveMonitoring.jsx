import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Gauge, Thermometer, Waves, Zap } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Card, HealthBadge, PageHeader, RiskBadge, RiskBar, SimBadge, StatCard } from '../components/ui'
import SimulatorPanel from '../components/SimulatorPanel'
import TrendChart from '../charts/TrendChart'
import { COLORS, num, time } from '../utils/format'

export default function LiveMonitoring() {
  const [deviceId, setDeviceId] = useState('TX-001')
  const devices = usePolling(api.latest, 2000)
  const history = usePolling(() => api.history(deviceId, 90), 2000, [deviceId])
  const dev = devices.data?.items.find((d) => d.device_id === deviceId)
  const rows = (history.data?.items || []).map((r) => ({ ...r, label: time(r.ts) }))
  const last = rows[rows.length - 1]

  return (
    <>
      <PageHeader title="Live Energy Monitoring" subtitle="Real-time voltage, current, temperature and consumption for a selected device.">
        <SimBadge />
      </PageHeader>

      <div className="mb-5 flex flex-wrap gap-2">
        {(devices.data?.items || []).map((d) => {
          const active = d.device_id === deviceId
          const dot = { LOW: 'bg-green-500', MEDIUM: 'bg-amber-500', HIGH: 'bg-orange-500', CRITICAL: 'bg-red-500' }[d.risk_level]
          return (
            <button key={d.device_id} onClick={() => setDeviceId(d.device_id)}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                active ? 'bg-navy-900 text-white shadow' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'}`}>
              <span className={`h-2 w-2 rounded-full ${dot}`} /> {d.device_id}
            </button>
          )
        })}
      </div>

      <Async state={history}>
        {() => (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Zap} label="Voltage" value={num(dev?.voltage ?? last?.voltage, 1)} unit="V" tone="blue" />
              <StatCard icon={Waves} label="Current" value={num(dev?.current ?? last?.current, 1)} unit="A" tone="cyan" />
              <StatCard icon={Thermometer} label="Temperature" value={num(dev?.temperature ?? last?.temperature, 1)} unit="°C" tone="orange" />
              <StatCard icon={Gauge} label="Power draw" value={num(dev?.power_kw ?? last?.power_kw, 1)} unit="kW" tone="indigo" />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2" title={`${deviceId} - last ${rows.length} readings`}
                subtitle={dev ? dev.location : ''}
                action={dev && <HealthBadge status={dev.health_status} />}>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div><p className="mb-1 text-xs font-medium text-slate-500">Voltage (V)</p>
                    <TrendChart data={rows} series={[{ key: 'voltage', name: 'Voltage', color: COLORS.voltage }]} unit="V" height={180} legend={false} /></div>
                  <div><p className="mb-1 text-xs font-medium text-slate-500">Current (A)</p>
                    <TrendChart data={rows} series={[{ key: 'current', name: 'Current', color: COLORS.current }]} unit="A" height={180} legend={false} /></div>
                  <div><p className="mb-1 text-xs font-medium text-slate-500">Temperature (°C)</p>
                    <TrendChart data={rows} series={[{ key: 'temperature', name: 'Temperature', color: COLORS.temperature }]} unit="°C" height={180} legend={false} /></div>
                  <div><p className="mb-1 text-xs font-medium text-slate-500">Power consumption (kW)</p>
                    <TrendChart data={rows} series={[{ key: 'power_kw', name: 'Power', color: COLORS.power }]} unit="kW" area height={180} legend={false} /></div>
                </div>
              </Card>

              <div className="space-y-5">
                {dev && (
                  <Card title="Current risk" subtitle="Combines the ML model, thresholds and recent history">
                    <div className="flex items-end justify-between">
                      <span className="tabular text-4xl font-semibold text-slate-900">{Math.round(dev.risk_score)}<span className="text-base font-normal text-slate-400"> / 100</span></span>
                      <RiskBadge level={dev.risk_level} />
                    </div>
                    <RiskBar score={dev.risk_score} level={dev.risk_level} className="mt-3" />
                    <p className="mt-3 text-xs text-slate-500">
                      ML anomaly score {num(dev.anomaly_score, 2)} - {dev.is_anomaly ? <strong className="text-red-600">flagged as unusual</strong> : 'within normal pattern'}
                    </p>
                    <Link to={`/devices/${deviceId}`} className="mt-3 inline-block text-xs font-medium text-blue-600 hover:underline">
                      Open device details & explanation →
                    </Link>
                  </Card>
                )}
                <SimulatorPanel deviceId={deviceId} compact onChange={() => { devices.refresh(); history.refresh() }} />
              </div>
            </div>
          </>
        )}
      </Async>
    </>
  )
}
