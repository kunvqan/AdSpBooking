import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { loadChallenge, safeNext, saveChallenge } from '../features/auth/types'
import type { AuthResult, OtpChallenge } from '../features/auth/types'

export function VerifyOtpPage() {
  const auth = useAuth()
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [challenge, setChallenge] = useState(loadChallenge)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const serverNow = challenge
    ? challenge.serverNow + now - (challenge.receivedAt ?? now)
    : now
  const remaining = challenge
    ? Math.max(0, Math.ceil((challenge.expiresAt - serverNow) / 1000))
    : 0
  const resendWait = challenge
    ? Math.max(0, Math.ceil((challenge.resendAt - serverNow) / 1000))
    : 0
  async function verify(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!challenge) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await auth.post<AuthResult>('/auth/otp/verify', {
        challengeId: challenge.challengeId,
        code,
      })
      sessionStorage.removeItem('adspbooking:otp')
      if (result.kind === 'registered')
        navigate('/login', { replace: true, state: { notice: result.message } })
      else if (result.kind === 'reset-authorized') {
        sessionStorage.setItem('adspbooking:reset', JSON.stringify(result))
        navigate('/reset-password', { replace: true })
      } else if (result.kind === 'authenticated') {
        auth.applySession(result.session)
        localStorage.setItem('adspbooking:auth-change', String(Date.now()))
        navigate(safeNext(params.get('next')), { replace: true })
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể xác thực OTP.', 'Unable to verify OTP.'),
      )
    } finally {
      setBusy(false)
    }
  }
  async function resend() {
    if (!challenge) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const value = await auth.post<OtpChallenge>('/auth/otp/resend', {
        challengeId: challenge.challengeId,
      })
      setChallenge(saveChallenge(value))
      setCode('')
      setNow(Date.now())
      setMessage(
        t(
          'Đã yêu cầu gửi lại. Vui lòng kiểm tra mã mới nhất trong email.',
          'Resend requested. Please check your email for the latest code.',
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể gửi lại OTP.', 'Unable to resend OTP.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title={t('Xác thực email', 'Email Verification')}
      footer={
        <p>
          <Link
            to={
              challenge?.purpose === 'reset-password'
                ? '/forgot-password'
                : challenge?.purpose === 'link-google'
                  ? '/login'
                  : '/register'
            }
          >
            {t('Bắt đầu lại', 'Start over')}
          </Link>
        </p>
      }
    >
      {!challenge ? (
        <div className="auth-form">
          <p className="auth-intro">
            {t(
              'Chưa có yêu cầu xác thực. Hãy đăng ký hoặc yêu cầu đặt lại mật khẩu trước.',
              'No verification request found. Please sign up or request a password reset first.',
            )}
          </p>
          <Link to="/register" className="auth-submit">
            {t('Đăng ký', 'Sign Up')}
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={verify}>
          <p className="auth-intro">
            {challenge.purpose === 'reset-password'
              ? t(
                  'Nếu email đã có tài khoản, mã xác thực đã được gửi đến ',
                  'If an account exists for this email, a verification code has been sent to ',
                )
              : challenge.purpose === 'link-google'
                ? t(
                    'Nhập mã gửi đến email để xác nhận liên kết Google: ',
                    'Enter the code sent to your email to confirm linking Google: ',
                  )
                : t(
                    'Mã xác thực đã được gửi đến ',
                    'A verification code has been sent to ',
                  )}
            <strong>{challenge.emailHint}</strong>.{' '}
            {t('Kiểm tra cả thư mục spam.', 'Please check your spam folder too.')}
          </p>
          <AuthField
            id="otp-code"
            label={t('Mã OTP', 'OTP Code')}
            value={code}
            change={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            minLength={6}
            required
            placeholder={t('Nhập 6 chữ số', 'Enter 6-digit code')}
          />
          <p className="auth-hint" role="timer">
            {remaining
              ? `${t('Mã còn hiệu lực', 'Code expires in')} ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
              : t(
                  'Mã đã hết hạn. Vui lòng bắt đầu lại.',
                  'Code has expired. Please start over.',
                )}
          </p>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="auth-success" role="status">
              {message}
            </p>
          )}
          <button
            type="submit"
            className="auth-submit"
            disabled={busy || !remaining || auth.status !== 'ready'}
          >
            {busy ? t('ĐANG XỬ LÝ…', 'VERIFYING…') : t('XÁC THỰC', 'VERIFY')}
          </button>
          <button
            type="button"
            className="auth-resend"
            disabled={
              busy || resendWait > 0 || !remaining || auth.status !== 'ready'
            }
            onClick={() => {
              void resend()
            }}
          >
            {resendWait > 0
              ? `${t('Gửi lại mã sau', 'Resend code in')} ${resendWait}s`
              : t('Gửi lại mã OTP', 'Resend OTP code')}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
