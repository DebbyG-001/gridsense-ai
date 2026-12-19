import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export function Field({ label, type = 'text', value, onChange, error, hint, autoComplete, autoFocus }) {
  const [show, setShow] = useState(false)
  const isPw = type === 'password'
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <div className="relative mt-1">
        <input type={isPw && show ? 'text' : type} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} autoFocus={autoFocus} aria-invalid={!!error}
          className={`block w-full rounded-lg border px-3 py-2.5 text-sm font-normal text-slate-900 outline-none transition focus:ring-2 ${
            error ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:border-blue-500 focus:ring-blue-100'} ${isPw ? 'pr-10' : ''}`} />
        {isPw && (
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600">
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error ? <span className="mt-1 block text-xs font-normal text-red-600">{error}</span>
        : hint ? <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span> : null}
    </label>
  )
}
