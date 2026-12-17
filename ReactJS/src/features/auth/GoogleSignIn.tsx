import { useCallback, useEffect, useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { useNavigate } from 'react-router'
import { requestJson } from '../../lib/api'
import { usePreferences } from '../../lib/preferences.context'
import { useAuth } from './auth.context'
import { isGoogleConfigured } from './google.config'
import { saveChallenge } from './types'
import type { AuthResult } from './types'

export function GoogleSignIn({ next }: { next: string }) {
  const auth = useAuth()
  const { t } = usePreferences()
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
          setError(
            t('Chưa thể tải đăng nhập Google.', 'Could not load Google sign-in.'),
          )
      },
    )
    return () => controller.abort()
  }, [auth.status, googleEnabled, load, t])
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
        cause instanceof Error
          ? cause.message
          : t('Không thể đăng nhập Google.', 'Unable to sign in with Google.'),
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
        <span>{t('hoặc', 'or')}</span>
      </div>
      {busy ? (
        <p role="status">{t('Đang xác thực Google…', 'Verifying with Google…')}</p>
      ) : nonce && auth.status === 'ready' ? (
        <GoogleLogin
          key={nonce}
          nonce={nonce}
          onSuccess={(result) => {
            void login(result.credential)
          }}
          onError={() => {
            setError(
              t(
                'Đăng nhập Google đã bị hủy hoặc không thành công.',
                'Google sign-in was cancelled or failed.',
              ),
            )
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
              .catch(() =>
                setError(
                  t(
                    'Chưa thể tải đăng nhập Google.',
                    'Could not load Google sign-in.',
                  ),
                ),
              )
          }}
        >
          {t('Tải đăng nhập Google', 'Load Google Sign-In')}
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
