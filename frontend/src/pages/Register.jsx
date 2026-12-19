import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Field } from '../components/Field'
import { useAuth } from '../hooks/useAuth'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export default function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }))

  if (user) return <Navigate to="/dashboard" replace />

  const validate = () => {
    const e = {}
    if (!f.name.trim()) e.name = 'Enter your name.'
    if (!EMAIL.test(f.email.trim())) e.email = 'Enter a valid email address.'
    if (f.password.length < 8) e.password = 'Use at least 8 characters.'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e); setFormError('')
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await register(f.name, f.email, f.password)
      navigate('/dashboard', { replace: true })
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }

  return (
    <AuthShell title="Create your account" subtitle="Register to explore the GridSense AI demonstration platform."
      footer={<>Already registered? <Link to="/login" className="font-medium text-blue-600 hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{formError}</div>}
        <Field label="Full name" value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" autoFocus />
        <Field label="Email" type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <Field label="Password" type="password" value={f.password} onChange={set('password')} error={errors.password}
          hint="At least 8 characters." autoComplete="new-password" />
        <Field label="Confirm password" type="password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
        <button type="submit" disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:bg-blue-300">
          {busy && <Loader2 size={16} className="animate-spin" />} Create account
        </button>
        <p className="text-xs leading-relaxed text-slate-500">
          Demo platform: every account has administrator access to simulated data. Do not reuse an important password.
        </p>
      </form>
    </AuthShell>
  )
}
