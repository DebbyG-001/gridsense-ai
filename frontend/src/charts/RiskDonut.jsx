import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { RISK } from '../utils/format'

export default function RiskDonut({ data, height = 220 }) {
  const rows = data.filter((d) => d.devices > 0)
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={rows} dataKey="devices" nameKey="level" innerRadius="55%" outerRadius="85%" paddingAngle={2}
            isAnimationActive={false}>
            {rows.map((d) => <Cell key={d.level} fill={RISK[d.level].bar} />)}
          </Pie>
          <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
            formatter={(v, n) => [`${v} device${v === 1 ? '' : 's'}`, n]} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
