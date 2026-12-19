import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { ago, num } from '../utils/format'
import { HealthBadge, RiskBadge } from './ui'

/** Table of devices with their latest readings. Rows open the device detail page. */
export default function DeviceTable({ items }) {
  const navigate = useNavigate()
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <th className="px-4 py-2.5 font-medium">Device</th>
            <th className="px-3 py-2.5 font-medium">Location</th>
            <th className="px-3 py-2.5 text-right font-medium">Voltage</th>
            <th className="px-3 py-2.5 text-right font-medium">Current</th>
            <th className="px-3 py-2.5 text-right font-medium">Temp</th>
            <th className="px-3 py-2.5 text-right font-medium">Consumption</th>
            <th className="px-3 py-2.5 font-medium">Health</th>
            <th className="px-3 py-2.5 font-medium">Risk</th>
            <th className="px-3 py-2.5 font-medium">Updated</th>
            <th className="w-6" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((d) => (
            <tr key={d.device_id} onClick={() => navigate(`/devices/${d.device_id}`)}
              className={`cursor-pointer transition hover:bg-slate-50 ${d.is_anomaly ? 'bg-red-50/60' : ''}`}>
              <td className="px-4 py-3 font-semibold text-slate-900">{d.device_id}</td>
              <td className="px-3 py-3 text-slate-600">{d.location}</td>
              <td className="tabular px-3 py-3 text-right">{num(d.voltage, 1)} <span className="text-xs text-slate-400">V</span></td>
              <td className="tabular px-3 py-3 text-right">{num(d.current, 1)} <span className="text-xs text-slate-400">A</span></td>
              <td className="tabular px-3 py-3 text-right">{num(d.temperature, 1)} <span className="text-xs text-slate-400">°C</span></td>
              <td className="tabular px-3 py-3 text-right">{num(d.power_kw, 1)} <span className="text-xs text-slate-400">kW</span></td>
              <td className="px-3 py-3"><HealthBadge status={d.health_status} /></td>
              <td className="px-3 py-3"><RiskBadge level={d.risk_level} score={d.risk_score} /></td>
              <td className="px-3 py-3 text-xs text-slate-500">{ago(d.last_seen)}</td>
              <td className="pr-3 text-slate-300"><ChevronRight size={16} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
