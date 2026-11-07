import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
import { saveChallenge } from '../features/auth/types'
import type { OtpChallenge } from '../features/auth/types'

export function ForgotPasswordPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const challenge = await auth.post<OtpChallenge>('/auth/forgot-password', {
        email,
      })
      saveChallenge(challenge)
      navigate('/verify-email')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Không thể yêu cầu đặt lại mật khẩu.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title="Quên mật khẩu"
      footer={
        <p>
          <Link to="/login">Quay lại đăng nhập</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <p className="auth-intro">
          Nhập email đã đăng ký để nhận mã xác thực đặt lại mật khẩu.
        </p>
        <AuthField
          id="forgot-email"
          label="Email của bạn?"
          type="email"
          value={email}
          change={setEmail}
          required
          maxLength={254}
          autoComplete="email"
          placeholder="Nhập email đã đăng ký"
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
          {busy ? 'ĐANG GỬI YÊU CẦU…' : 'GỬI MÃ XÁC THỰC'}
        </button>
      </form>
    </AuthLayout>
  )
}
