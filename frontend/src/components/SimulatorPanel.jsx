import { useState } from 'react'
import { Flame, Play, Square, Siren, RotateCcw, FlaskConical } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Button, Card, SimBadge } from './ui'
import { useToast } from './Toast'

const TYPES = [
  { v: '', label: 'Random type' },
  { v: 'overheating', label: 'Overheating' },
  { v: 'voltage_sag', label: 'Voltage sag' },
  { v: 'voltage_surge', label: 'Voltage surge' },
  { v: 'overload', label: 'Overload' },
  { v: 'combined', label: 'Combined fault' },
]

/** Demo controls: start/stop the simulator and inject anomalies into a device. */
export default function SimulatorPanel({ deviceId, onChange, compact = false }) {
  const toast = useToast()
  const status = usePolling(api.simStatus, 2500)
  const devices = status.data?.devices || []
  const [selected, setSelected] = useState('TX-003')
  const [kind, setKind] = useState('')
  const [busy, setBusy] = useState(false)
  const target = deviceId || selected
  const running = status.data?.running
  const mode = devices.find((d) => d.device_id === target)?.mode || 'normal'

  const run = async (fn, okMsg) => {
    setBusy(true)
    try {
      const res = await fn()
      toast(res?.note || okMsg, res?.note ? 'err' : 'ok')
      await status.refresh()
      onChange?.()
    } catch (e) {
      toast(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Demo controls"
      subtitle="Trigger simulated conditions to demonstrate detection, risk scoring and alerts"
      action={<SimBadge />}
    >
      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <Button variant="secondary" size="sm" icon={Square} disabled={busy} onClick={() => run(api.simStop, 'Simulator stopped')}>
            Stop simulator
          </Button>
        ) : (
          <Button size="sm" icon={Play} disabled={busy} onClick={() => run(api.simStart, 'Simulator started')}>
            Start simulator
          </Button>
        )}
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className={`h-2 w-2 rounded-full ${running ? 'live-dot bg-green-500' : 'bg-slate-300'}`} />
          {running ? `Running · every ${status.data?.interval_seconds}s` : 'Stopped'}
        </span>
      </div>

      <div className={`mt-4 grid gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
        {!deviceId && (
          <label className="text-xs font-medium text-slate-600">
            Device
            <select value={selected} onChange={(e) => setSelected(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {devices.map((d) => (
                <option key={d.device_id} value={d.device_id}>
                  {d.device_id}{d.mode !== 'normal' ? `  (${d.mode})` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-xs font-medium text-slate-600">
          Anomaly type
          <select value={kind} onChange={(e) => setKind(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            {TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="warning" size="sm" icon={Flame} disabled={busy}
          onClick={() => run(() => api.inject(target, 'warning', kind || undefined), `Warning condition injected on ${target}`)}>
          Inject warning
        </Button>
        <Button variant="danger" size="sm" icon={Siren} disabled={busy}
          onClick={() => run(() => api.inject(target, 'fault', kind || undefined), `Fault condition injected on ${target}`)}>
          Inject fault
        </Button>
        <Button variant="secondary" size="sm" icon={RotateCcw} disabled={busy || mode === 'normal'}
          onClick={() => run(() => api.inject(target, 'normal'), `${target} returned to normal`)}>
          Clear
        </Button>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <FlaskConical size={13} />
        {target} is currently in <strong className="text-slate-700">{mode}</strong> mode.
      </p>
    </Card>
  )
}
