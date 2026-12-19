import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Async, Card, EmptyState, PageHeader, SimBadge } from '../components/ui'
import DeviceTable from '../components/DeviceTable'

const FILTERS = ['All', 'Healthy', 'Warning', 'Critical']

export default function Devices() {
  const devices = usePolling(api.devices, 3000)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('All')

  const items = useMemo(() => {
    const all = devices.data?.items || []
    return all.filter(
      (d) =>
        (filter === 'All' || d.health_status === filter) &&
        `${d.device_id} ${d.location} ${d.name}`.toLowerCase().includes(q.toLowerCase()),
    )
  }, [devices.data, q, filter])

  return (
    <>
      <PageHeader title="Device Management" subtitle="All monitored transformers with their latest readings, health and risk. Select a device for full details.">
        <SimBadge />
      </PageHeader>
      <Card pad={false}
        title={`${items.length} device${items.length === 1 ? '' : 's'}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-0.5">
              {FILTERS.map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>{f}</button>
              ))}
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search device or location"
                className="w-56 rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-sm" />
            </div>
          </div>
        }>
        <Async state={devices}>
          {() => (items.length ? <DeviceTable items={items} /> : <EmptyState title="No devices match" hint="Try clearing the search or filter." />)}
        </Async>
      </Card>
    </>
  )
}
