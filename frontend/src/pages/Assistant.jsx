import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Send, Sparkles, KeyRound, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { usePolling } from '../hooks/usePolling'
import { Button, Card, PageHeader, SimBadge } from '../components/ui'
import RichText from '../components/RichText'

const SUGGESTIONS = [
  'Give me a one-paragraph status summary of the fleet.',
  'Which devices need attention first, and why?',
  'Explain what the anomaly model is flagging right now.',
  'What do the open alerts mean and what should a technician check?',
  'Can this system predict when a transformer will fail?',
]

export default function Assistant() {
  const status = usePolling(api.assistantStatus, 0)
  const [msgs, setMsgs] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const bottom = useRef(null)
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  const send = async (text) => {
    const message = (text ?? input).trim()
    if (!message || busy) return
    const history = msgs.filter((m) => !m.error).slice(-10).map(({ role, content }) => ({ role, content }))
    setMsgs((m) => [...m, { role: 'user', content: message }])
    setInput(''); setBusy(true)
    try {
      const r = await api.assistantChat(message, history)
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', content: e.message, error: true }])
    } finally { setBusy(false) }
  }

  const configured = status.data?.configured

  return (
    <>
      <PageHeader title="AI Assistant" subtitle="Ask questions about the fleet. Answers come from Google Gemini, grounded in live platform data.">
        <SimBadge />
      </PageHeader>

      {status.data && !configured && (
        <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <KeyRound className="mt-0.5 shrink-0" size={18} />
          <div>
            <strong>Gemini is not set up yet.</strong> Create a free key at{' '}
            <a className="underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>,
            put <code className="rounded bg-amber-100 px-1">GEMINI_API_KEY=your-key</code> in <code className="rounded bg-amber-100 px-1">backend/.env</code> and restart the backend.
          </div>
        </div>
      )}

      <Card pad={false} className="flex h-[calc(100vh-15rem)] min-h-[420px] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {msgs.length === 0 && (
            <div className="mx-auto max-w-xl py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600"><Sparkles size={24} /></span>
              <p className="mt-3 text-sm font-medium text-slate-800">What would you like to know?</p>
              <p className="mt-1 text-xs text-slate-500">
                The assistant sees the current device readings, risk scores, open alerts and recent flagged readings.
                It explains results; detection and scoring are done by the ML model and risk engine.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} disabled={!configured} onClick={() => send(s)}
                    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50">{s}</button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                m.role === 'user' ? 'bg-navy-900 text-white' : m.error ? 'bg-red-50 text-red-700 ring-1 ring-red-200' : 'bg-slate-100 text-slate-800'}`}>
                {m.role === 'user' ? <p className="text-sm">{m.content}</p> : <RichText text={m.content} />}
              </div>
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Gemini is thinking…</div>}
          <div ref={bottom} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send() }} className="flex gap-2 border-t border-slate-200 p-3">
          {msgs.length > 0 && <Button variant="ghost" icon={Trash2} onClick={() => setMsgs([])} title="Clear conversation" />}
          <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Ask about devices, alerts, risk scores…"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          <button type="submit" disabled={busy || !input.trim() || !configured}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-blue-300">
            <Send size={15} /> Send
          </button>
        </form>
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        AI answers can be wrong. Data is simulated, thresholds are demonstration values and nothing here predicts failures.
        See <Link to="/settings" className="underline">Settings</Link> for model details.
      </p>
    </>
  )
}
