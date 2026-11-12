import { io } from 'socket.io-client'
import { API_URL } from '../../lib/api'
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

export function useVenueUpdates(venueId: number, refresh: () => void) {
  useEffect(() => {
    const base = new URL(API_URL, window.location.origin)
    const socket = io(`${base.origin}/availability`, {
      path: base.pathname.replace(/\/$/, '') + '/booking-chat/socket.io',
      transports: ['websocket'],
      auth: { venueId },
      autoConnect: false,
    })
    let timer: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(refresh, 150)
    }
    socket.on('connect', sync)
    socket.on('availability:changed', (event: { venueId?: number }) => {
      if (event.venueId === venueId) sync()
    })
    socket.connect()
    return () => {
      if (timer) clearTimeout(timer)
      socket.disconnect()
    }
  }, [venueId, refresh])
}
