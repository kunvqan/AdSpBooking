import { createContext, useContext } from 'react'
import type { SessionInfo } from './types'

export type AuthContextValue = {
  session: SessionInfo | null
  status: 'loading' | 'ready' | 'error'
  refresh: (signal?: AbortSignal) => Promise<SessionInfo>
  applySession: (value: SessionInfo) => void
  post: <T>(
    path: string,
    body?: unknown,
    method?: 'POST' | 'PATCH' | 'DELETE',
  ) => Promise<T>
  logout: () => Promise<void>
}
export const AuthContext = createContext<AuthContextValue | null>(null)
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider chưa được cấu hình.')
  return value
}
