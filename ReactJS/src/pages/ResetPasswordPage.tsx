import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import type { AuthResult } from '../features/auth/types'

function resetTicket(): { resetToken: string; expiresAt: number } | null {
  try {
    const value = JSON.parse(
      sessionStorage.getItem('adspbooking:reset') ?? 'null',
    )
    return value &&
      typeof value.resetToken === 'string' &&
      value.expiresAt > Date.now()
      ? value
      : null
  } catch {
    return null
  }
}
export function ResetPasswordPage() {
  const auth = useAuth()
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [ticket] = useState(resetTicket)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ticket) return
    if (password !== confirmation) {
      setError(
        t('Nhập lại mật khẩu chưa khớp.', 'Password confirmation does not match.'),
      )
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await auth.post<
        Extract<AuthResult, { kind: 'password-reset' }>
      >('/auth/reset-password', {
        resetToken: ticket.resetToken,
        password,
        confirmPassword: confirmation,
      })
      auth.applySession(result.session)
      sessionStorage.removeItem('adspbooking:reset')
      localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      navigate('/login', { replace: true, state: { notice: result.message } })
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể đặt lại mật khẩu.', 'Unable to reset password.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title={t('Đặt lại mật khẩu', 'Reset Password')}
      footer={
        <p>
          <Link to="/login">{t('Quay lại đăng nhập', 'Back to sign in')}</Link>
        </p>
      }
    >
      {!ticket ? (
        <div className="auth-form">
          <p className="auth-intro">
            {t(
              'Yêu cầu đã hết hạn hoặc chưa xác thực OTP.',
              'The request has expired or OTP has not been verified.',
            )}
          </p>
          <Link className="auth-submit" to="/forgot-password">
            {t('Yêu cầu mã mới', 'Request a new code')}
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <p className="auth-intro">
            {t(
              'Đặt mật khẩu mới từ 8 đến 128 ký tự. Các phiên đăng nhập cũ sẽ bị thu hồi.',
              'Choose a new password (8–128 characters). Existing sessions will be signed out.',
            )}
          </p>
          <AuthField
            id="reset-password"
            label={t('Mật khẩu mới (*)', 'New password (*)')}
            type="password"
            value={password}
            change={setPassword}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            placeholder={t('Nhập mật khẩu mới', 'Enter new password')}
          />
          <AuthField
            id="reset-confirm"
            label={t('Nhập lại mật khẩu', 'Confirm password')}
            type="password"
            value={confirmation}
            change={setConfirmation}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            placeholder={t('Nhập lại mật khẩu mới', 'Re-enter new password')}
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
              ? t('ĐANG CẬP NHẬT…', 'UPDATING…')
              : t('ĐỔI MẬT KHẨU', 'CHANGE PASSWORD')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
