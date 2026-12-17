import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { AuthLayout } from '../layouts/AuthLayout'
import { AuthField } from '../features/auth/AuthField'
import { GoogleSignIn } from '../features/auth/GoogleSignIn'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { safeNext, saveChallenge } from '../features/auth/types'
import type { OtpChallenge } from '../features/auth/types'

export function RegisterPage() {
  const auth = useAuth()
  const { t } = usePreferences()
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
      invalid.phone = t(
        'Vui lòng nhập số điện thoại Việt Nam hợp lệ.',
        'Please enter a valid Vietnamese phone number.',
      )
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))
      invalid.email = t(
        'Vui lòng nhập email hợp lệ.',
        'Please enter a valid email address.',
      )
    if (fields.name.trim().length < 2)
      invalid.name = t(
        'Họ tên cần ít nhất 2 ký tự.',
        'Full name must be at least 2 characters.',
      )
    if (fields.password.length < 8 || fields.password.length > 128)
      invalid.password = t(
        'Mật khẩu cần từ 8 đến 128 ký tự.',
        'Password must be between 8 and 128 characters.',
      )
    if (fields.confirmPassword !== fields.password || !fields.confirmPassword)
      invalid.confirmPassword = t(
        'Nhập lại mật khẩu chưa khớp.',
        'Password confirmation does not match.',
      )
    setErrors(invalid)
    setError('')
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      const challenge = await auth.post<OtpChallenge>('/auth/register', fields)
      saveChallenge(challenge)
      navigate(`/verify-email?next=${encodeURIComponent(next)}`)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể đăng ký.', 'Unable to sign up.'),
      )
    } finally {
      setBusy(false)
    }
  }
  if (auth.status === 'ready' && auth.session?.user)
    return <Navigate to="/account" replace />
  return (
    <AuthLayout
      title={t('Đăng ký', 'Sign Up')}
      footer={
        <>
          <p>
            {t('Bạn đã có tài khoản?', 'Already have an account?')}{' '}
            <Link to="/login">{t('Đăng nhập', 'Sign in')}</Link>
          </p>
          <GoogleSignIn next={next} />
        </>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField
          id="register-phone"
          label={t('Số điện thoại của bạn?', 'Your phone number')}
          type="tel"
          phone
          value={fields.phone}
          change={(v) => change('phone', v)}
          error={errors.phone}
          required
          autoComplete="tel-national"
          maxLength={20}
          placeholder={t('Nhập số điện thoại', 'Enter phone number')}
        />
        <AuthField
          id="register-email"
          label={t('Email của bạn?', 'Your email')}
          type="email"
          value={fields.email}
          change={(v) => change('email', v)}
          error={errors.email}
          required
          autoComplete="email"
          maxLength={254}
          placeholder={t('Nhập email của bạn', 'Enter your email')}
        />
        <AuthField
          id="register-name"
          label={t('Tên đầy đủ (*)', 'Full name (*)')}
          value={fields.name}
          change={(v) => change('name', v)}
          error={errors.name}
          required
          autoComplete="name"
          maxLength={100}
          placeholder={t('Nhập họ và tên', 'Enter full name')}
        />
        <AuthField
          id="register-password"
          label={t('Mật khẩu (*)', 'Password (*)')}
          type="password"
          value={fields.password}
          change={(v) => change('password', v)}
          error={errors.password}
          required
          autoComplete="new-password"
          maxLength={128}
          placeholder={t('Nhập mật khẩu (*)', 'Enter password (*)')}
        />
        <p className="auth-hint">
          {t(
            'Mật khẩu từ 8 đến 128 ký tự.',
            'Password must be 8 to 128 characters.',
          )}
        </p>
        <AuthField
          id="register-confirm"
          label={t('Nhập lại mật khẩu', 'Confirm password')}
          type="password"
          value={fields.confirmPassword}
          change={(v) => change('confirmPassword', v)}
          error={errors.confirmPassword}
          required
          autoComplete="new-password"
          maxLength={128}
          placeholder={t('Nhập lại mật khẩu', 'Re-enter password')}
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
            ? t('ĐANG GỬI OTP…', 'SENDING OTP…')
            : t('ĐĂNG KÝ', 'SIGN UP')}
        </button>
        <p className="auth-hint auth-center">
          {t(
            'Tài khoản được tạo sau khi bạn xác thực OTP qua email.',
            'Your account will be created after email OTP verification.',
          )}
        </p>
      </form>
    </AuthLayout>
  )
}
