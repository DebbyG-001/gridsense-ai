import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from '../services/api'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken()) // only wait if a saved session might exist

  useEffect(() => {
    if (!getToken()) return
    api.me().then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('gridsense:logout', onLogout)
    return () => window.removeEventListener('gridsense:logout', onLogout)
  }, [])

  const accept = (res) => { setToken(res.token); setUser(res.user); return res.user }
  const login = useCallback(async (email, password) => accept(await api.login(email, password)), [])
  const register = useCallback(async (name, email, password) => accept(await api.register(name, email, password)), [])
  const logout = useCallback(() => { setToken(null); setUser(null) }, [])

  return <Ctx.Provider value={{ user, loading, login, register, logout }}>{children}</Ctx.Provider>
}
