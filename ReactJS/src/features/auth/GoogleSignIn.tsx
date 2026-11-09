import { useCallback, useEffect, useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { useNavigate } from 'react-router'
import { requestJson } from '../../lib/api'
import { useAuth } from './auth.context'
import { isGoogleConfigured } from './google.config'
import { saveChallenge } from './types'
import type { AuthResult } from './types'

export function GoogleSignIn({ next }: { next: string }) {
  const auth = useAuth()
  const googleEnabled = isGoogleConfigured && auth.session?.googleEnabled === true
  const navigate = useNavigate()
  const [nonce, setNonce] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async (signal?: AbortSignal) => {
    const result = await requestJson<{ nonce: string }>(
      '/auth/google/challenge',
      signal,
    )
    return result.nonce
  }, [])
  useEffect(() => {
    if (!googleEnabled || auth.status !== 'ready') return
    const controller = new AbortController()
    void load(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setNonce(value)
      },
      () => {
        if (!controller.signal.aborted)
          setError('Chưa thể tải đăng nhập Google.')
      },
    )
    return () => controller.abort()
  }, [auth.status, googleEnabled, load])
  async function login(credential?: string) {
    if (!credential || !nonce) return
    setBusy(true)
    setError('')
    try {
      const result = await auth.post<AuthResult>('/auth/google', {
        credential,
        nonce,
      })
      if (result.kind === 'authenticated') {
        auth.applySession(result.session)
        localStorage.setItem('adspbooking:auth-change', String(Date.now()))
        navigate(next, { replace: true })
      } else if (result.kind === 'otp') {
        saveChallenge(result)
        navigate(`/verify-email?next=${encodeURIComponent(next)}`)
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể đăng nhập Google.',
      )
      setNonce('')
      void load()
        .then(setNonce)
        .catch(() => {})
    } finally {
      setBusy(false)
    }
  }
  if (!googleEnabled) return null
  return (
    <div className="google-signin">
      <div className="auth-divider">
        <span>hoặc</span>
      </div>
      {busy ? (
        <p role="status">Đang xác thực Google…</p>
      ) : nonce && auth.status === 'ready' ? (
        <GoogleLogin
          key={nonce}
          nonce={nonce}
          onSuccess={(result) => {
            void login(result.credential)
          }}
          onError={() => {
            setError('Đăng nhập Google đã bị hủy hoặc không thành công.')
            void load()
              .then(setNonce)
              .catch(() => {})
          }}
          text="signin_with"
          theme="outline"
          size="large"
          width="400"
          useOneTap={false}
        />
      ) : (
        <button
          className="google-retry"
          type="button"
          disabled={auth.status !== 'ready'}
          onClick={() => {
            setError('')
            void load()
              .then(setNonce)
              .catch(() => setError('Chưa thể tải đăng nhập Google.'))
          }}
        >
          Tải đăng nhập Google
        </button>
      )}
      {error && (
        <p className="auth-google-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
