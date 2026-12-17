import { useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { GoogleSignIn } from '../features/auth/GoogleSignIn'
import { useAuth } from '../features/auth/auth.context'
import { safeNext } from '../features/auth/types'
import type { SessionInfo } from '../features/auth/types'
import { usePreferences } from '../lib/preferences.context'

export function LoginPage() {
  const auth = useAuth()
  const { t } = usePreferences()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [method, setMethod] = useState<'email' | 'phone'>('email')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const notice: unknown = location.state?.notice
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const session = await auth.post<SessionInfo>('/auth/login', {
        method,
        identifier,
        password,
      })
      auth.applySession(session)
      localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      navigate(next, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể đăng nhập.')
    } finally {
      setBusy(false)
    }
  }
  if (auth.status === 'ready' && auth.session?.user)
    return <Navigate to={next} replace />
  return (
    <AuthLayout
      title={t('Đăng nhập', 'Sign In')}
      footer={
        <>
          <p>
            {t('Bạn chưa có tài khoản?', "Don't have an account?")}{' '}
            <Link to={`/register?next=${encodeURIComponent(next)}`}>
              {t('Đăng ký', 'Sign Up')}
            </Link>
          </p>
          <GoogleSignIn next={next} />
        </>
      }
    >
      <div
        className="auth-tabs"
        role="tablist"
        aria-label={t('Cách đăng nhập', 'Sign-in method')}
      >
        {(['email', 'phone'] as const).map((item) => (
          <button
            key={item}
            id={`tab-${item}`}
            type="button"
            role="tab"
            aria-selected={method === item}
            aria-controls="login-panel"
            tabIndex={method === item ? 0 : -1}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                const other = item === 'phone' ? 'email' : 'phone'
                setMethod(other)
                setIdentifier('')
                setError('')
                document.getElementById(`tab-${other}`)?.focus()
              }
            }}
            onClick={() => {
              setMethod(item)
              setIdentifier('')
              setError('')
            }}
          >
            {item === 'phone' ? t('Số điện thoại', 'Phone number') : 'Email'}
          </button>
        ))}
      </div>
      <form
        className="auth-form"
        id="login-panel"
        role="tabpanel"
        aria-labelledby={`tab-${method}`}
        onSubmit={submit}
      >
        {typeof notice === 'string' && (
          <p className="auth-success" role="status">
            {notice}
          </p>
        )}
        <AuthField
          id="login-identifier"
          label={
            method === 'phone'
              ? t('Số điện thoại của bạn?', 'Your phone number')
              : t('Email của bạn?', 'Your email')
          }
          type={method === 'phone' ? 'tel' : 'email'}
          phone={method === 'phone'}
          value={identifier}
          change={setIdentifier}
          required
          maxLength={method === 'phone' ? 20 : 254}
          autoComplete="username"
          placeholder={
            method === 'phone'
              ? t('Nhập số điện thoại', 'Enter your phone number')
              : t('Nhập email của bạn', 'Enter your email')
          }
        />
        <AuthField
          id="login-password"
          label={t('Mật khẩu (*)', 'Password (*)')}
          type="password"
          value={password}
          change={setPassword}
          required
          maxLength={128}
          autoComplete="current-password"
          placeholder={t('Nhập mật khẩu (*)', 'Enter your password (*)')}
        />
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="auth-submit"
          disabled={busy || auth.status !== 'ready'}
        >
          {busy
            ? t('ĐANG ĐĂNG NHẬP…', 'SIGNING IN…')
            : t('ĐĂNG NHẬP', 'SIGN IN')}
        </button>
        <p className="auth-form-bottom">
          {t('Bạn quên mật khẩu?', 'Forgot your password?')}{' '}
          <Link to="/forgot-password">{t('Quên mật khẩu', 'Reset password')}</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
