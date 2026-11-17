import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, requestJson } from '../../lib/api'
import { AuthContext } from './auth.context'
import type { SessionInfo } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const latest = useRef<SessionInfo | null>(null)
  const version = useRef(0)
  const applySession = useCallback((value: SessionInfo) => {
    version.current++
    latest.current = value
    setSession(value)
    setStatus('ready')
  }, [])
  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const current = ++version.current
      try {
        const value = await requestJson<SessionInfo>('/auth/session', signal)
        if (!signal?.aborted && current === version.current) applySession(value)
        return value
      } catch (error) {
        if (!signal?.aborted && current === version.current) setStatus('error')
        throw error
      }
    },
    [applySession],
  )
  useEffect(() => {
    const controller = new AbortController()
    void refresh(controller.signal).catch(() => {})
    return () => controller.abort()
  }, [refresh])
  useEffect(() => {
    const sync = () => {
      void refresh().catch(() => {})
    }
    const storage = (event: StorageEvent) => {
      if (event.key === 'adspbooking:auth-change') sync()
    }
    window.addEventListener('auth:expired', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener('auth:expired', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('storage', storage)
    }
  }, [refresh])
  const post = useCallback(
    async <T,>(
      path: string,
      body: unknown = {},
      method: 'POST' | 'PATCH' | 'DELETE' = 'POST',
    ): Promise<T> => {
      const current = latest.current ?? (await refresh())
      const multipart = body instanceof FormData
      try {
        return await requestJson<T>(path, undefined, {
          method,
          headers: {
            ...(multipart ? {} : { 'Content-Type': 'application/json' }),
            'X-CSRF-Token': current.csrfToken,
          },
          body: multipart ? body : JSON.stringify(body),
        })
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.code === 'CSRF_INVALID')
        )
          await refresh().catch(() => {})
        throw error
      }
    },
    [refresh],
  )
  const logout = useCallback(async () => {
    const value = await post<SessionInfo>('/auth/logout')
    applySession(value)
    sessionStorage.removeItem('adspbooking:otp')
    sessionStorage.removeItem('adspbooking:reset')
    localStorage.setItem('adspbooking:auth-change', String(Date.now()))
  }, [post, applySession])
  const value = useMemo(
    () => ({ session, status, refresh, applySession, post, logout }),
    [session, status, refresh, applySession, post, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
