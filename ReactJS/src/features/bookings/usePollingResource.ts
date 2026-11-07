import { useCallback, useEffect, useState } from 'react'

export function usePollingResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  interval = 10000,
) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ key: string; data?: T; error?: Error }>({
    key,
  })
  useEffect(() => {
    let stopped = false,
      running = false
    const controller = new AbortController()
    async function refresh() {
      if (running || stopped) return
      running = true
      try {
        const data = await load(controller.signal)
        if (!stopped) setState({ key, data })
      } catch (error) {
        if (!stopped)
          setState((old) => ({
            key,
            data: old.key === key ? old.data : undefined,
            error:
              error instanceof Error
                ? error
                : new Error('Không thể tải dữ liệu.'),
          }))
      } finally {
        running = false
      }
    }
    const sync = () => {
      if (!document.hidden) void refresh()
    }
    void refresh()
    const timer = window.setInterval(sync, interval)
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      stopped = true
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [key, load, interval, attempt])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  return {
    data: state.key === key ? state.data : undefined,
    error: state.key === key ? state.error : undefined,
    retry,
  }
}
