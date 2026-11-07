import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { GoogleSignIn } from '../features/auth/GoogleSignIn'
import { useAuth } from '../features/auth/auth.context'
import { safeNext, saveChallenge } from '../features/auth/types'
import type { OtpChallenge } from '../features/auth/types'

export function RegisterPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [fields, setFields] = useState({
    phone: '',
    email: '',
    name: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<
    Partial<Record<keyof typeof fields, string>>
  >({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function change(key: keyof typeof fields, value: string) {
    setFields((old) => ({ ...old, [key]: value }))
    setErrors((old) => ({ ...old, [key]: '' }))
    setError('')
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid: typeof errors = {}
    if (
      !/^(?:0[35789]\d{8}|[35789]\d{8}|\+?840?[35789]\d{8})$/.test(
        fields.phone.replace(/[\s().-]/g, ''),
      )
    )
      invalid.phone = 'Vui lòng nhập số điện thoại Việt Nam hợp lệ.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))
      invalid.email = 'Vui lòng nhập email hợp lệ.'
    if (fields.name.trim().length < 2)
      invalid.name = 'Họ tên cần ít nhất 2 ký tự.'
    if (fields.password.length < 12 || fields.password.length > 128)
      invalid.password = 'Mật khẩu cần từ 12 đến 128 ký tự.'
    if (fields.confirmPassword !== fields.password || !fields.confirmPassword)
      invalid.confirmPassword = 'Nhập lại mật khẩu chưa khớp.'
    setErrors(invalid)
    setError('')
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      const challenge = await auth.post<OtpChallenge>('/auth/register', fields)
      saveChallenge(challenge)
      navigate(`/verify-email?next=${encodeURIComponent(next)}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể đăng ký.')
    } finally {
      setBusy(false)
    }
  }
  if (auth.status === 'ready' && auth.session?.user)
    return <Navigate to="/account" replace />
  return (
    <AuthLayout
      title="Đăng ký"
      footer={
        <>
          <p>
            Bạn đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </p>
          <GoogleSignIn next={next} />
        </>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField
          id="register-phone"
          label="Số điện thoại của bạn?"
          type="tel"
          phone
          value={fields.phone}
          change={(v) => change('phone', v)}
          error={errors.phone}
          required
          autoComplete="tel-national"
          maxLength={20}
          placeholder="Nhập số điện thoại"
        />
        <AuthField
          id="register-email"
          label="Email của bạn?"
          type="email"
          value={fields.email}
          change={(v) => change('email', v)}
          error={errors.email}
          required
          autoComplete="email"
          maxLength={254}
          placeholder="Nhập email của bạn"
        />
        <AuthField
          id="register-name"
          label="Tên đầy đủ (*)"
          value={fields.name}
          change={(v) => change('name', v)}
          error={errors.name}
          required
          autoComplete="name"
          maxLength={100}
          placeholder="Nhập họ và tên"
        />
        <AuthField
          id="register-password"
          label="Mật khẩu (*)"
          type="password"
          value={fields.password}
          change={(v) => change('password', v)}
          error={errors.password}
          required
          autoComplete="new-password"
          maxLength={128}
          placeholder="Nhập mật khẩu (*)"
        />
        <p className="auth-hint">Mật khẩu từ 12 đến 128 ký tự.</p>
        <AuthField
          id="register-confirm"
          label="Nhập lại mật khẩu"
          type="password"
          value={fields.confirmPassword}
          change={(v) => change('confirmPassword', v)}
          error={errors.confirmPassword}
          required
          autoComplete="new-password"
          maxLength={128}
          placeholder="Nhập lại mật khẩu"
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
          {busy ? 'ĐANG GỬI OTP…' : 'ĐĂNG KÝ'}
        </button>
        <p className="auth-hint auth-center">
          Tài khoản được tạo sau khi bạn xác thực OTP qua email.
        </p>
      </form>
    </AuthLayout>
  )
}
