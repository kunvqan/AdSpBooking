import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { saveChallenge } from '../features/auth/types'
import type { OtpChallenge } from '../features/auth/types'

export function ForgotPasswordPage() {
  const auth = useAuth()
  const { t } = usePreferences()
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
          : t(
              'Không thể yêu cầu đặt lại mật khẩu.',
              'Unable to request password reset.',
            ),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title={t('Quên mật khẩu', 'Forgot Password')}
      footer={
        <p>
          <Link to="/login">{t('Quay lại đăng nhập', 'Back to sign in')}</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <p className="auth-intro">
          {t(
            'Nhập email đã đăng ký để nhận mã xác thực đặt lại mật khẩu.',
            'Enter your registered email to receive a password reset verification code.',
          )}
        </p>
        <AuthField
          id="forgot-email"
          label={t('Email của bạn?', 'Your email')}
          type="email"
          value={email}
          change={setEmail}
          required
          maxLength={254}
          autoComplete="email"
          placeholder={t('Nhập email đã đăng ký', 'Enter your registered email')}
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
            ? t('ĐANG GỬI YÊU CẦU…', 'SENDING REQUEST…')
            : t('GỬI MÃ XÁC THỰC', 'SEND VERIFICATION CODE')}
        </button>
      </form>
    </AuthLayout>
  )
}
