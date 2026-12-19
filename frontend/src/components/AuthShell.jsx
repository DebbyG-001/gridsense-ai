import { Link } from 'react-router-dom'
import { Activity, ScanSearch, Wrench, Zap } from 'lucide-react'

const POINTS = [
  [Activity, 'Live monitoring', 'Voltage, current, temperature and consumption per transformer.'],
  [ScanSearch, 'Explainable anomaly detection', 'See which sensor is unusual and by how much.'],
  [Wrench, 'Maintenance priorities', 'Risk-based inspection recommendations for technicians.'],
]

/** Two-column layout shared by the sign-in and registration pages. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-10 text-slate-300 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '36px 36px' }} />
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15"><Zap size={22} className="text-accent" /></span>
          <span className="text-lg font-semibold text-white">GridSense AI</span>
        </Link>
        <div className="relative mt-auto mb-auto max-w-md">
          <h2 className="text-3xl font-semibold leading-snug text-white">Spot abnormal electricity patterns earlier.</h2>
          <ul className="mt-8 space-y-5">
            {POINTS.map(([Icon, t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-navy-700"><Icon size={16} className="text-accent" /></span>
                <span><span className="block text-sm font-medium text-white">{t}</span><span className="text-sm text-slate-400">{d}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Demonstration platform · simulated sensor data · not a certified safety system.</p>
      </aside>

      <main className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link to="/" className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900"><Zap size={18} className="text-accent" /></span>
            <span className="font-semibold text-slate-900">GridSense AI</span>
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </main>
    </div>
  )
}
