import { CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { COLORS } from '../utils/format'

/** Current vs temperature. Flagged readings are drawn in red on top of normal ones. */
export default function AnomalyScatter({ points, height = 300 }) {
  const normal = points.filter((p) => !p.is_anomaly)
  const flagged = points.filter((p) => p.is_anomaly)
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 8, right: 12, left: -4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis type="number" dataKey="current" name="Current" unit=" A" domain={['auto', 'auto']} tickLine={false} />
          <YAxis type="number" dataKey="temperature" name="Temperature" unit="°C" domain={['auto', 'auto']} tickLine={false} width={52} />
          <Tooltip cursor={{ strokeDasharray: '3 3' }}
            contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
            formatter={(v, n) => [typeof v === 'number' ? v.toFixed(1) : v, n]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Scatter name="Normal" data={normal} fill={COLORS.normal} fillOpacity={0.55} isAnimationActive={false} />
          <Scatter name="Flagged by model" data={flagged} fill={COLORS.anomaly} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
