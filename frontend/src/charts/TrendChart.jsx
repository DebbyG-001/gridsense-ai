import {
  Area, AreaChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

/**
 * Generic time-series chart.
 * series: [{ key, name, color }]   refLines: [{ y, label, color }]
 */
export default function TrendChart({
  data, xKey = 'label', series, height = 240, unit = '', area = false, refLines = [],
  yDomain = ['auto', 'auto'], legend = true,
}) {
  const Chart = area ? AreaChart : LineChart
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <Chart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey={xKey} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} minTickGap={36} />
          <YAxis tickLine={false} axisLine={false} domain={yDomain} width={48} unit={unit} />
          <Tooltip
            contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
            formatter={(v, n) => [`${typeof v === 'number' ? v.toFixed(1) : v}${unit ? ` ${unit}` : ''}`, n]}
          />
          {legend && series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />}
          {refLines.map((r) => (
            <ReferenceLine key={r.label} y={r.y} stroke={r.color || '#94a3b8'} strokeDasharray="5 4"
              label={{ value: r.label, position: 'insideTopRight', fontSize: 10, fill: r.color || '#64748b' }} />
          ))}
          {series.map((s) =>
            area ? (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color}
                fill={s.color} fillOpacity={0.12} strokeWidth={2} dot={false} isAnimationActive={false} />
            ) : (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color}
                strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            ),
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  )
}
