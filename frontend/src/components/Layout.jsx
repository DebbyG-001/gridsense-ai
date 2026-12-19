import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, BarChart3, Bell, Cpu, LayoutDashboard, LogOut, Menu, ScanSearch, Settings, Sparkles, Wrench, X, Zap,
} from 'lucide-react'
import { useOverview } from '../hooks/useOverview'
import { useAuth } from '../hooks/useAuth'
import { SimBadge } from './ui'

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/live', label: 'Live Monitoring', icon: Activity },
  { to: '/devices', label: 'Devices', icon: Cpu },
  { to: '/anomalies', label: 'Anomaly Detection', icon: ScanSearch },
  { to: '/maintenance', label: 'Predictive Maintenance', icon: Wrench },
  { to: '/alerts', label: 'Alert Centre', icon: Bell },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function Sidebar({ onNavigate }) {
  const { data } = useOverview()
  const openAlerts = (data?.active_critical_alerts || 0) + (data?.active_warning_alerts || 0)
  return (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15">
          <Zap size={20} className="text-accent" />
        </span>
        <div>
          <div className="text-base font-semibold leading-tight text-white">GridSense AI</div>
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Energy intelligence</div>
        </div>
      </div>
      <nav className="mt-2 flex-1 space-y-0.5 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-navy-700 text-white shadow-inner' : 'hover:bg-navy-800 hover:text-white'}`}>
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {to === '/alerts' && openAlerts > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-semibold text-white">{openAlerts}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 rounded-lg bg-navy-800 p-3 text-[11px] leading-relaxed text-slate-400">
        Demonstration system. Readings are simulated and thresholds are not certified safety limits.
      </div>
    </div>
  )
}

function TopBar({ onMenu }) {
  const { data, error } = useOverview()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const loc = useLocation()
  const title = NAV.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label || 'GridSense AI'
  const crit = data?.active_critical_alerts || 0
  const warn = data?.active_warning_alerts || 0
  const running = data?.simulator?.running

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu size={20} />
      </button>
      <h2 className="text-sm font-semibold text-slate-800 sm:text-base">{title}</h2>
      <div className="ml-auto flex items-center gap-3">
        <SimBadge className="hidden sm:inline-flex" />
        <span className="hidden items-center gap-1.5 text-xs text-slate-500 md:flex">
          <span className={`h-2 w-2 rounded-full ${error ? 'bg-red-500' : running ? 'live-dot bg-green-500' : 'bg-slate-300'}`} />
          {error ? 'Backend offline' : running ? 'Live' : 'Paused'}
        </span>
        <button onClick={() => navigate('/alerts')} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Alerts">
          <Bell size={19} />
          {crit + warn > 0 && (
            <span className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${crit ? 'bg-red-500' : 'bg-amber-500'}`}>
              {crit + warn}
            </span>
          )}
        </button>
        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-xs font-semibold uppercase text-white">
            {(user?.name || 'U').split(' ').map((w) => w[0]).slice(0, 2).join('')}
          </span>
          <span className="hidden max-w-40 text-xs leading-tight sm:block">
            <span className="block truncate font-medium text-slate-800">{user?.name}</span>
            <span className="capitalize text-slate-500">{user?.role}</span>
          </span>
          <button onClick={() => { logout(); navigate('/') }} title="Sign out" aria-label="Sign out"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </header>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 lg:block"><Sidebar /></aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 shadow-xl">
            <button className="absolute right-2 top-3 z-10 rounded p-1 text-slate-300" onClick={() => setOpen(false)} aria-label="Close menu">
              <X size={18} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <TopBar onMenu={() => setOpen(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
