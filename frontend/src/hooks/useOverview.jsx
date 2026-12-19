import { createContext, useContext } from 'react'
import { api } from '../services/api'
import { usePolling } from './usePolling'

const Ctx = createContext(null)

/** One shared poll of /api/dashboard/overview for the whole app (top bar + Overview page). */
export function OverviewProvider({ children }) {
  const state = usePolling(api.overview, 3000)
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const useOverview = () => useContext(Ctx)
