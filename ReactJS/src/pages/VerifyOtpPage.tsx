import { useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { useAuth } from '../features/auth/auth.context'
import { loadChallenge, safeNext, saveChallenge } from '../features/auth/types'
import type { AuthResult, OtpChallenge } from '../features/auth/types'

export function VerifyOtpPage() {
  const auth = useAuth()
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
        cause instanceof Error ? cause.message : 'Không thể xác thực OTP.',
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
        'Đã yêu cầu gửi lại. Vui lòng kiểm tra mã mới nhất trong email.',
      )
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Không thể gửi lại OTP.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout
      title="Xác thực email"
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
            Bắt đầu lại
          </Link>
        </p>
      }
    >
      {!challenge ? (
        <div className="auth-form">
          <p className="auth-intro">
            Chưa có yêu cầu xác thực. Hãy đăng ký hoặc yêu cầu đặt lại mật khẩu
            trước.
          </p>
          <Link to="/register" className="auth-submit">
            Đăng ký
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={verify}>
          <p className="auth-intro">
            {challenge.purpose === 'reset-password'
              ? 'Nếu email đã có tài khoản, mã xác thực đã được gửi đến '
              : challenge.purpose === 'link-google'
                ? 'Nhập mã gửi đến email để xác nhận liên kết Google: '
                : 'Mã xác thực đã được gửi đến '}
            <strong>{challenge.emailHint}</strong>. Kiểm tra cả thư mục spam.
          </p>
          <AuthField
            id="otp-code"
            label="Mã OTP"
            value={code}
            change={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            minLength={6}
            required
            placeholder="Nhập 6 chữ số"
          />
          <p className="auth-hint" role="timer">
            {remaining
              ? `Mã còn hiệu lực ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
              : 'Mã đã hết hạn. Vui lòng bắt đầu lại.'}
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
            className="auth-submit"
            disabled={busy || !remaining || auth.status !== 'ready'}
          >
            {busy ? 'ĐANG XỬ LÝ…' : 'XÁC THỰC'}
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
              ? `Gửi lại mã sau ${resendWait}s`
              : 'Gửi lại mã OTP'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
