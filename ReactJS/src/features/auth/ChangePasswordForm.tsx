import { useState, type SubmitEvent } from 'react'
import { AuthField } from './AuthField'
import { useAuth } from './auth.context'
import type { SessionInfo } from './types'
import { usePreferences } from '../../lib/preferences.context'

export function ChangePasswordForm() {
  const auth = useAuth()
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  function close() {
    setOpen(false)
    setCurrentPassword('')
    setPassword('')
    setConfirmation('')
    setError('')
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (password !== confirmation) {
      setError('Nhập lại mật khẩu chưa khớp.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const session = await auth.post<SessionInfo>('/auth/change-password', {
        currentPassword,
        password,
        confirmPassword: confirmation,
      })
      auth.applySession(session)
      localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      close()
      setSaved(true)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Chưa đổi được mật khẩu.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="account-security">
      {open ? (
        <form className="account-password-form" onSubmit={submit}>
          <p>
            {t(
              'Mật khẩu mới cần từ 8 đến 128 ký tự. Các phiên đăng nhập khác sẽ hết hiệu lực sau khi lưu.',
              'New password must be 8–128 characters. Other signed-in sessions will be signed out after saving.',
            )}
          </p>
          <AuthField
            id="account-current-password"
            label={t('Mật khẩu hiện tại', 'Current password')}
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={currentPassword}
            change={setCurrentPassword}
            disabled={busy}
          />
          <AuthField
            id="account-new-password"
            label={t('Mật khẩu mới', 'New password')}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            change={setPassword}
            disabled={busy}
          />
          <AuthField
            id="account-confirm-password"
            label={t('Nhập lại mật khẩu mới', 'Confirm new password')}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={confirmation}
            change={setConfirmation}
            disabled={busy}
          />
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="account-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              {busy
                ? t('Đang lưu…', 'Saving…')
                : t('Lưu mật khẩu mới', 'Save New Password')}
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={close}
              disabled={busy}
            >
              {t('Hủy', 'Cancel')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setSaved(false)
              setOpen(true)
            }}
          >
            {t('Đổi mật khẩu', 'Change Password')}
          </button>
          {saved && (
            <p className="auth-success" role="status">
              {t('Đã đổi mật khẩu.', 'Password updated.')}
            </p>
          )}
        </>
      )}
    </div>
  )
}
