import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Calls `fn` immediately and then every `intervalMs`.
 * Returns { data, error, loading, refresh }. Old data stays on screen while
 * a refresh is in flight or fails, so the UI never flickers to empty.
 */
export function usePolling(fn, intervalMs = 3000, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const fnRef = useRef(fn)
  fnRef.current = fn

  const load = useCallback(async () => {
    try {
      const data = await fnRef.current()
      setState({ data, error: null, loading: false })
    } catch (e) {
      setState((s) => ({ ...s, error: e.message, loading: false }))
    }
  }, [])

  useEffect(() => {
    let alive = true
    let timer
    const tick = async () => {
      try {
        const data = await fnRef.current()
        if (alive) setState({ data, error: null, loading: false })
      } catch (e) {
        if (alive) setState((s) => ({ ...s, error: e.message, loading: false }))
      }
      if (alive && intervalMs) timer = setTimeout(tick, intervalMs)
    }
    setState((s) => ({ ...s, loading: s.data == null }))
    tick()
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps])

  return { ...state, refresh: load }
}
