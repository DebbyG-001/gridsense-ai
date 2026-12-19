import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

/** Simple bar chart. colorFor(row) optionally colours each bar. */
export default function BarCompare({ data, xKey, yKey, name, color = '#2563eb', height = 240, unit = '', colorFor }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey={xKey} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} />
          <YAxis tickLine={false} axisLine={false} width={48} unit={unit} allowDecimals={false} />
          <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
            formatter={(v) => [`${v}${unit ? ` ${unit}` : ''}`, name || yKey]} cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey={yKey} name={name} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {colorFor && data.map((row, i) => <Cell key={i} fill={colorFor(row)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
