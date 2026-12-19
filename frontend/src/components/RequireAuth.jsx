import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Loading } from './ui'

/** Wrap protected pages: signed-out visitors are sent to /login and returned afterwards. */
export default function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex h-full items-center justify-center"><Loading label="Checking your session…" /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}
