// Every backend call lives here, so pages never hardcode URLs.
// Dev: empty base -> Vite proxies /api to FastAPI. Deployed: set VITE_API_URL.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

const TOKEN_KEY = 'gridsense.token'
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } }
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* private mode */ } }

async function request(method, path, body) {
  const token = getToken()
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('Cannot reach the GridSense backend. Is it running on port 8000?')
  }
  if (res.status === 401 && token && !path.startsWith('/api/auth/login')) {
    setToken(null)
    window.dispatchEvent(new Event('gridsense:logout'))
  }
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const j = await res.json()
      if (typeof j.detail === 'string') detail = j.detail
      else if (Array.isArray(j.detail)) detail = j.detail.map((d) => d.msg).join('; ')
    } catch { /* keep default */ }
    throw new Error(detail)
  }
  return res.json()
}

const qs = (params = {}) => {
  const s = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ).toString()
  return s ? `?${s}` : ''
}

export const api = {
  login: (email, password) => request('POST', '/api/auth/login', { email, password }),
  register: (name, email, password) => request('POST', '/api/auth/register', { name, email, password }),
  me: () => request('GET', '/api/auth/me'),
  health: () => request('GET', '/api/health'),
  overview: () => request('GET', '/api/dashboard/overview'),
  devices: () => request('GET', '/api/devices'),
  device: (id) => request('GET', `/api/devices/${id}`),
  latest: () => request('GET', '/api/sensors/latest'),
  history: (id, limit = 90) => request('GET', `/api/sensors/history/${id}${qs({ limit })}`),
  anomalies: (p) => request('GET', `/api/anomalies${qs(p)}`),
  alerts: (p) => request('GET', `/api/alerts${qs(p)}`),
  updateAlert: (id, status, note) => request('PATCH', `/api/alerts/${id}`, { status, note }),
  maintenance: () => request('GET', '/api/maintenance'),
  updateMaintenance: (id, status) => request('PATCH', `/api/maintenance/${id}`, { status }),
  analytics: (hours = 24) => request('GET', `/api/analytics${qs({ hours })}`),
  simStatus: () => request('GET', '/api/simulator/status'),
  simStart: () => request('POST', '/api/simulator/start', {}),
  simStop: () => request('POST', '/api/simulator/stop'),
  inject: (device_id, mode, anomaly_type) =>
    request('POST', '/api/simulator/inject-anomaly', { device_id, mode, anomaly_type }),
  settings: () => request('GET', '/api/settings'),
  saveSettings: (thresholds) => request('PUT', '/api/settings', { thresholds }),
  resetSettings: () => request('POST', '/api/settings/reset'),
  assistantStatus: () => request('GET', '/api/assistant/status'),
  assistantChat: (message, history) => request('POST', '/api/assistant/chat', { message, history }),
  explainAlert: (id) => request('POST', `/api/assistant/explain-alert/${id}`),
  draftReport: (deviceId) => request('POST', `/api/assistant/report/${deviceId}`),
  resetDemo: () => request('POST', '/api/admin/reset'),
}
