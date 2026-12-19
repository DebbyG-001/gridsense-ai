import { useEffect, useState } from 'react'
import { RotateCcw, Save, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Button, Card, Disclaimer, PageHeader, Pill } from '../components/ui'
import { useToast } from '../components/Toast'

const GROUPS = [
  ['Voltage', ['nominal_voltage', 'voltage_warn_pct', 'voltage_crit_pct']],
  ['Temperature', ['temp_warn_c', 'temp_crit_c']],
  ['Current load', ['rated_current_a', 'current_warn_pct', 'current_crit_pct']],
  ['Risk bands (score 0-100)', ['risk_medium_min', 'risk_high_min', 'risk_critical_min']],
]

export default function Settings() {
  const state = usePolling(api.settings, 0)
  const toast = useToast()
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (state.data) setForm(state.data.thresholds) }, [state.data])

  const save = async () => {
    setBusy(true)
    try {
      await api.saveSettings(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)])))
      toast('Thresholds saved - new readings use them immediately')
      state.refresh()
    } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  const reset = async () => {
    try { await api.resetSettings(); toast('Thresholds restored to defaults'); state.refresh() } catch (e) { toast(e.message, 'err') }
  }
  const resetDemo = async () => {
    if (!window.confirm('Delete all readings and alerts and regenerate 24 h of simulated history?')) return
    setBusy(true)
    try { const r = await api.resetDemo(); toast(`Demo data reset (${r.seeded_readings} simulated readings)`) } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Demonstration thresholds, model information and system status." />
      <Async state={state}>
        {(s) => (
          <>
            <Disclaimer>{s.disclaimer}</Disclaimer>
            <div className="grid gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2" title="Risk thresholds" subtitle="Configurable demonstration values used by the risk engine"
                action={<div className="flex gap-2">
                  <Button variant="secondary" size="sm" icon={RotateCcw} onClick={reset}>Defaults</Button>
                  <Button size="sm" icon={Save} disabled={busy} onClick={save}>Save</Button></div>}>
                <div className="space-y-6">
                  {GROUPS.map(([title, keys]) => (
                    <div key={title}>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {keys.map((k) => (
                          <label key={k} className="text-xs font-medium text-slate-600">
                            {s.labels[k].label} <span className="text-slate-400">({s.labels[k].unit})</span>
                            <input type="number" step="any" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                              className="tabular mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" />
                            <span className="text-[11px] text-slate-400">default {s.defaults[k]}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="space-y-5">
                <Card title="Anomaly model">
                  <p className="text-sm text-slate-700">{s.model.algorithm}</p>
                  <p className="mt-1 text-xs text-slate-500">Trained {s.model.trained_at} · scikit-learn {s.model.sklearn_version}</p>
                  <p className="mt-2 text-xs text-slate-500">{s.model.disclaimer}</p>
                </Card>
                <Card title="System">
                  <ul className="space-y-2 text-sm">
                    <li className="flex justify-between"><span className="text-slate-500">Data source</span><Pill tone="indigo">SIMULATED</Pill></li>
                    <li className="flex justify-between"><span className="text-slate-500">Simulator</span><span>{s.simulator.running ? `running (${s.simulator.interval_seconds}s)` : 'stopped'}</span></li>
                    <li className="flex justify-between"><span className="text-slate-500">Gemini AI</span><Pill tone={s.gemini.configured ? 'green' : 'amber'}>{s.gemini.configured ? s.gemini.model : 'key not set'}</Pill></li>
                    <li className="flex justify-between"><span className="text-slate-500">AWS sync</span><Pill tone={s.aws.enabled ? 'green' : 'slate'}>{s.aws.enabled ? `on · ${s.aws.region}` : 'off (local mode)'}</Pill></li>
                    <li className="flex justify-between"><span className="text-slate-500">S3 bucket</span><span>{s.aws.s3_bucket || '-'}</span></li>
                    <li className="flex justify-between"><span className="text-slate-500">SNS alerts</span><span>{s.aws.sns_configured ? 'configured' : 'not configured'}</span></li>
                    <li className="flex justify-between gap-4"><span className="text-slate-500">Authentication</span><span className="text-right text-xs">{s.authentication}</span></li>
                  </ul>
                </Card>
                <Card title="Demo data">
                  <p className="mb-3 text-xs text-slate-500">Clear everything and regenerate 24 h of simulated history - handy before a live demo.</p>
                  <Button variant="danger" size="sm" icon={Trash2} disabled={busy} onClick={resetDemo}>Reset demo data</Button>
                </Card>
              </div>
            </div>
          </>
        )}
      </Async>
    </>
  )
}
