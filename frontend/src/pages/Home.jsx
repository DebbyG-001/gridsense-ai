import { Link } from 'react-router-dom'
import {
  Activity, ArrowRight, BarChart3, Bell, BrainCircuit, Cloud, Cpu, Database, FlaskConical, Gauge,
  Radio, ScanSearch, ShieldAlert, Sparkles, Wrench, Zap,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const FEATURES = [
  [Activity, 'Live energy monitoring', 'Voltage, current, temperature and consumption for every transformer, refreshed every few seconds.'],
  [ScanSearch, 'Explainable anomaly detection', 'An Isolation Forest model flags unusual readings and tells you which sensor deviates and by how much.'],
  [Gauge, 'Equipment risk scoring', 'A 0-100 score from the model, temperature, voltage and current behaviour, and recent history, banded LOW to CRITICAL.'],
  [Wrench, 'Predictive maintenance', 'Risk-based inspection priorities for authorised technicians. No invented failure dates.'],
  [Bell, 'Alert management', 'Critical and warning alerts with recommended actions. Acknowledge and resolve from one place.'],
  [Sparkles, 'Gemini AI assistant', 'Ask questions in plain language, get alert explanations and draft maintenance reports from Google Gemini, grounded in live data.'],
  [BarChart3, 'Analytics & reports', 'Energy by device, hourly trends, anomaly activity and exportable CSV reports.'],
]

const STEPS = [
  [Radio, 'Sensors report', 'Voltage, current, temperature and power arrive from IoT devices (simulated in this demo).'],
  [BrainCircuit, 'AI looks for the unusual', 'The model compares each reading with learned healthy behaviour.'],
  [Gauge, 'Risk is scored', 'Model output and threshold checks combine into a 0-100 risk score per device.'],
  [ShieldAlert, 'People are told', 'Alerts and an inspection priority reach the control room dashboard.'],
]

const AWS = [
  ['AWS IoT Core', 'device messaging'], ['AWS Lambda', 'serverless ingestion'], ['Amazon DynamoDB', 'device & alert records'],
  ['Amazon S3', 'history & model artifacts'], ['Amazon SNS', 'critical notifications'], ['Google Gemini API', 'AI explanations & assistant'], ['Amazon SageMaker', 'planned model hosting'],
]

export default function Home() {
  const { user, logout } = useAuth()
  const primary = user
    ? <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-cyan-300">Open dashboard <ArrowRight size={16} /></Link>
    : <Link to="/register" className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-cyan-300">Get started <ArrowRight size={16} /></Link>

  return (
    <div className="min-h-full bg-white text-slate-800">
      {/* ------------------------------------------------------------ hero */}
      <header className="relative overflow-hidden bg-navy-950 text-slate-300">
        <div className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />

        <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15"><Zap size={19} className="text-accent" /></span>
            <span className="text-base font-semibold text-white">GridSense AI</span>
          </Link>
          <div className="hidden items-center gap-7 text-sm md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#aws" className="hover:text-white">Cloud</a>
          </div>
          <div className="flex items-center gap-2 text-sm">
            {user ? (
              <>
                <Link to="/dashboard" className="rounded-lg px-3 py-2 font-medium text-white hover:bg-white/10">Dashboard</Link>
                <button onClick={logout} className="rounded-lg px-3 py-2 hover:bg-white/10">Sign out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-2 font-medium text-white hover:bg-white/10">Sign in</Link>
                <Link to="/register" className="hidden rounded-lg bg-white/10 px-3.5 py-2 font-medium text-white hover:bg-white/20 sm:block">Create account</Link>
              </>
            )}
          </div>
        </nav>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.15fr_1fr] lg:pb-28 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200 ring-1 ring-violet-400/30">
              <FlaskConical size={13} /> Demonstration platform · simulated data
            </span>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
              Catch abnormal electricity patterns before they become outages.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">
              GridSense AI watches voltage, current, temperature and energy use across your transformers, flags what looks unusual,
              scores equipment risk and tells your team where to inspect first.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {primary}
              {!user && <Link to="/login" className="rounded-lg px-5 py-3 text-sm font-semibold text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/10">Sign in</Link>}
            </div>
          </div>

          {/* pipeline illustration (no data, just the flow) */}
          <div className="rounded-2xl bg-navy-900/80 p-6 ring-1 ring-white/10 backdrop-blur">
            <p className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-500">From sensor to action</p>
            <ol className="space-y-3">
              {[
                [Cpu, 'Transformer sensors', 'V · A · °C · kW', 'text-cyan-300'],
                [BrainCircuit, 'Anomaly model', 'Isolation Forest', 'text-violet-300'],
                [Gauge, 'Risk engine', 'LOW → CRITICAL', 'text-amber-300'],
                [Bell, 'Alert & inspection priority', 'Control-room dashboard', 'text-red-300'],
              ].map(([Icon, t, d, c], i, arr) => (
                <li key={t} className="relative flex items-center gap-4 rounded-xl bg-navy-800 px-4 py-3.5">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-950 ${c}`}><Icon size={20} /></span>
                  <span><span className="block text-sm font-medium text-white">{t}</span><span className="text-xs text-slate-400">{d}</span></span>
                  {i < arr.length - 1 && <span className="absolute -bottom-3 left-9 z-10 h-3 w-px bg-slate-600" />}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </header>

      {/* -------------------------------------------------------- features */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-3xl font-semibold tracking-tight text-slate-900">Everything the control room needs on one screen</h2>
        <p className="mt-3 max-w-2xl text-slate-600">Nine working pages, from the fleet overview to individual device diagnostics.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([Icon, t, d]) => (
            <div key={t} className="rounded-xl border border-slate-200 p-6 transition hover:border-blue-300 hover:shadow-sm">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Icon size={22} /></span>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------- how */}
      <section id="how" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">How it works</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([Icon, t, d], i) => (
              <div key={t} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-sm font-semibold text-white">{i + 1}</span>
                  <Icon size={20} className="text-blue-600" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-900">
            <strong>Honest by design.</strong> Anomaly detection flags readings that look unusual compared with healthy behaviour. It does not
            guarantee or forecast equipment failure. Risk thresholds are configurable demonstration values, not certified electrical safety limits.
            All readings in this demo are simulated and labelled as such.
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- aws */}
      <section id="aws" className="mx-auto max-w-6xl px-6 py-20">
        <div className="flex items-center gap-3"><Cloud className="text-blue-600" /><h2 className="text-3xl font-semibold tracking-tight text-slate-900">Built on AWS and Google Gemini</h2></div>
        <p className="mt-3 max-w-2xl text-slate-600">The ingestion path is designed so AWS IoT Core can replace the built-in simulator without changing the backend.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AWS.map(([n, d]) => (
            <div key={n} className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
              <Database size={18} className="text-slate-400" />
              <span><span className="block text-sm font-medium text-slate-900">{n}</span><span className="text-xs text-slate-500">{d}</span></span>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------- cta */}
      <section className="bg-navy-900">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-14 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-semibold text-white">See it detect a fault in under a minute</h2>
            <p className="mt-1 text-slate-400">Create an account, inject a simulated fault and watch the risk score and alert respond.</p>
          </div>
          {primary}
        </div>
      </section>

      <footer className="border-t border-slate-200 px-6 py-6 text-center text-xs text-slate-500">
        GridSense AI · hackathon demonstration · simulated data · not a certified safety or protection system
      </footer>
    </div>
  )
}
