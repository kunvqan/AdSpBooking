import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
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
      setError('Nhập lại mật khẩu chưa khớp.')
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
        cause instanceof Error ? cause.message : 'Không thể đặt lại mật khẩu.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title="Đặt lại mật khẩu"
      footer={
        <p>
          <Link to="/login">Quay lại đăng nhập</Link>
        </p>
      }
    >
      {!ticket ? (
        <div className="auth-form">
          <p className="auth-intro">
            Yêu cầu đã hết hạn hoặc chưa xác thực OTP.
          </p>
          <Link className="auth-submit" to="/forgot-password">
            Yêu cầu mã mới
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <p className="auth-intro">
            Đặt mật khẩu mới từ 12 đến 128 ký tự. Các phiên đăng nhập cũ sẽ bị
            thu hồi.
          </p>
          <AuthField
            id="reset-password"
            label="Mật khẩu mới (*)"
            type="password"
            value={password}
            change={setPassword}
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Nhập mật khẩu mới"
          />
          <AuthField
            id="reset-confirm"
            label="Nhập lại mật khẩu"
            type="password"
            value={confirmation}
            change={setConfirmation}
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
          />
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="auth-submit"
            disabled={busy || auth.status !== 'ready'}
          >
            {busy ? 'ĐANG CẬP NHẬT…' : 'ĐỔI MẬT KHẨU'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
