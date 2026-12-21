import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { ChangePasswordForm } from '../features/auth/ChangePasswordForm'
import type { SessionInfo } from '../features/auth/types'
import { imageUrl } from '../features/venues/api'
import { usePreferences } from '../lib/preferences.context'

function EditAccountProfile({
  name,
  phone,
  avatarUrl,
}: {
  name: string
  phone: string | null
  avatarUrl: string | null
}) {
  const auth = useAuth()
  const { t } = usePreferences()
  const [draft, setDraft] = useState<{
    name: string
    phone: string
    avatarUrl: string | null
  } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function uploadAvatar(files: FileList | null) {
    const file = files?.[0]
    if (!file || uploading) return
    if (file.size > 5 * 1024 * 1024) {
      setError(
        t(
          'Ảnh đại diện tối đa 5 MB (JPEG, PNG hoặc WebP).',
          'Avatar must be at most 5 MB (JPEG, PNG, or WebP).',
        ),
      )
      return
    }
    setUploading(true)
    setError('')
    try {
      const data = new FormData()
      data.append('file', file)
      const uploaded = await auth.post<{ id: number; url: string }>(
        '/media/images',
        data,
      )
      setDraft((current) =>
        current ? { ...current, avatarUrl: uploaded.url } : current,
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa tải được ảnh đại diện.', 'Unable to upload avatar.'),
      )
    } finally {
      setUploading(false)
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextName = draft?.name.trim()
    if (!draft || !nextName || saving || uploading) return

    setSaving(true)
    setError('')
    try {
      const result = await auth.post<{ session: SessionInfo }>(
        '/users/me',
        {
          name: nextName,
          phone: draft.phone,
          avatarUrl: draft.avatarUrl,
        },
        'PATCH',
      )
      auth.applySession(result.session)
      try {
        localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      } catch {
        /* Storage may be disabled. */
      }
      setDraft(null)
      setSaved(true)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa lưu được thông tin cá nhân.', 'Unable to save profile.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const unchanged =
    draft !== null &&
    draft.name.trim() === name &&
    draft.phone.trim() === (phone ?? '') &&
    (draft.avatarUrl ?? null) === (avatarUrl ?? null)

  return (
    <div className="account-name-editor">
      {draft === null ? (
        <>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setDraft({ name, phone: phone ?? '', avatarUrl })
              setSaved(false)
              setError('')
            }}
          >
            {t('Chỉnh sửa thông tin', 'Edit Profile')}
          </button>
          {saved && (
            <p className="auth-success" role="status">
              {t('Đã cập nhật thông tin cá nhân.', 'Profile updated.')}
            </p>
          )}
        </>
      ) : (
        <form onSubmit={(event) => void save(event)}>
          <div className="form-field">
            <label htmlFor="account-avatar-input">
              {t('Ảnh đại diện', 'Avatar')}
            </label>
            <div className="avatar-upload-row">
              <div className="account-avatar account-avatar-preview" aria-hidden="true">
                {draft.avatarUrl ? (
                  <img src={imageUrl(draft.avatarUrl)} alt="" />
                ) : (
                  (draft.name.trim() || name).charAt(0).toUpperCase()
                )}
              </div>
              <div className="avatar-upload-controls">
                <label className="button button-secondary avatar-file-btn">
                  {uploading
                    ? t('Đang tải ảnh…', 'Uploading…')
                    : t('Chọn ảnh mới', 'Upload Photo')}
                  <input
                    id="account-avatar-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || saving}
                    onChange={(event) => {
                      void uploadAvatar(event.target.files)
                      event.target.value = ''
                    }}
                  />
                </label>
                {draft.avatarUrl && (
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={uploading || saving}
                    onClick={() => setDraft({ ...draft, avatarUrl: null })}
                  >
                    {t('Gỡ ảnh', 'Remove')}
                  </button>
                )}
              </div>
            </div>
            <p className="auth-hint">
              {t(
                'Hỗ trợ JPEG, PNG, WebP, tối đa 5 MB.',
                'Supports JPEG, PNG, WebP up to 5 MB.',
              )}
            </p>
          </div>
          <div className="form-field">
            <label htmlFor="account-full-name">
              {t('Họ và tên', 'Full name')}
            </label>
            <input
              id="account-full-name"
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              value={draft.name}
              disabled={saving}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </div>
          <div className="form-field">
            <label htmlFor="account-phone">
              {t('Số điện thoại', 'Phone number')}
            </label>
            <input
              id="account-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={draft.phone}
              disabled={saving}
              placeholder={t('Ví dụ: 0901234567', 'e.g. 0901234567')}
              aria-describedby="account-phone-hint"
              onChange={(event) =>
                setDraft({ ...draft, phone: event.target.value })
              }
            />
            <p className="auth-hint" id="account-phone-hint">
              {t(
                'Có thể để trống. Số đã lưu có thể dùng để đăng nhập.',
                'Optional. A saved phone number can be used to sign in.',
              )}
            </p>
          </div>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="account-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={saving || uploading || !draft.name.trim() || unchanged}
            >
              {saving ? t('Đang lưu…', 'Saving…') : t('Lưu thông tin', 'Save Changes')}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={saving || uploading}
              onClick={() => {
                setDraft(null)
                setError('')
              }}
            >
              {t('Hủy', 'Cancel')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export function AccountPage() {
  const user = useAuth().session?.user
  const { t, roleLabel } = usePreferences()
  useEffect(() => {
    document.title = `${t('Tài khoản của bạn', 'Your Account')} | AdSpBooking`
  }, [t])
  if (!user) return null
  const avatarSrc = user.avatarUrl ? imageUrl(user.avatarUrl) : null
  return (
    <section className="container account-page">
      <p className="eyebrow">{t('THÔNG TIN CÁ NHÂN', 'ACCOUNT PROFILE')}</p>
      <h1>{t('Tài khoản của bạn', 'Your Account')}</h1>
      <div className="account-card">
        <div className="account-avatar" aria-hidden="true">
          {avatarSrc ? (
            <img src={avatarSrc} alt="" />
          ) : (
            user.name.charAt(0).toUpperCase()
          )}
        </div>
        <div>
          <h2>{user.name}</h2>
          <span className="account-role">{roleLabel(user.role)}</span>
        </div>
        <dl className="account-details">
          <div>
            <dt>Email</dt>
            <dd>
              {user.email}{' '}
              <span className="verified-tag">
                {t('Đã xác thực', 'Verified')}
              </span>
            </dd>
          </div>
          <div>
            <dt>{t('Số điện thoại', 'Phone number')}</dt>
            <dd>{user.phone ?? t('Chưa bổ sung số điện thoại', 'Not set')}</dd>
          </div>
          <div>
            <dt>{t('Đăng nhập bằng mật khẩu', 'Password login')}</dt>
            <dd>
              {user.hasPassword
                ? t('Đã thiết lập', 'Configured')
                : t('Chưa thiết lập', 'Not set')}
            </dd>
          </div>
          <div>
            <dt>{t('Đăng nhập Google', 'Google Sign-In')}</dt>
            <dd>
              {user.googleLinked
                ? t('Đã liên kết', 'Linked')
                : t('Chưa liên kết', 'Not linked')}
            </dd>
          </div>
        </dl>
        <div className="account-bottom-controls">
          <EditAccountProfile
            key={user.id}
            name={user.name}
            phone={user.phone}
            avatarUrl={user.avatarUrl ?? null}
          />
          {user.hasPassword ? (
            <ChangePasswordForm key={`password:${user.id}`} />
          ) : (
            <Link
              className="button button-secondary"
              to="/forgot-password"
              state={{ email: user.email, setupPassword: true }}
            >
              {t('Thiết lập mật khẩu', 'Set Password')}
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
