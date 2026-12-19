export const num = (v, d = 1) =>
  v === null || v === undefined || Number.isNaN(v)
    ? '-'
    : Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })

export const time = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'

export const shortTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'

export const dateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '-'

export const hourLabel = (h) => {
  // backend gives "2026-12-18T11" in UTC
  if (!h) return ''
  return new Date(`${h}:00:00Z`).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export const ago = (iso) => {
  if (!iso) return 'never'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 5) return 'just now'
  if (s < 60) return `${Math.floor(s)}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export const RISK = {
  LOW: { label: 'Low risk', cls: 'bg-green-100 text-green-700 ring-green-200', bar: '#16a34a' },
  MEDIUM: { label: 'Medium risk', cls: 'bg-amber-100 text-amber-800 ring-amber-200', bar: '#f59e0b' },
  HIGH: { label: 'High risk', cls: 'bg-orange-100 text-orange-800 ring-orange-200', bar: '#ea580c' },
  CRITICAL: { label: 'Critical risk', cls: 'bg-red-100 text-red-700 ring-red-200', bar: '#dc2626' },
}

export const COLORS = {
  voltage: '#2563eb',
  current: '#0891b2',
  temperature: '#ea580c',
  power: '#6366f1',
  energy: '#0ea5e9',
  anomaly: '#dc2626',
  normal: '#94a3b8',
}

export function downloadCsv(filename, rows) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
