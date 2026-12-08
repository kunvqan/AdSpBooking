import { useState, type FormEvent } from 'react'
import { useAuth } from '../features/auth/auth.context'
import { ChangePasswordForm } from '../features/auth/ChangePasswordForm'
import { roleNames } from '../features/auth/types'
import type { SessionInfo } from '../features/auth/types'
import { imageUrl } from '../features/venues/api'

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
      setError('Ảnh đại diện tối đa 5 MB (JPEG, PNG hoặc WebP).')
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
        cause instanceof Error ? cause.message : 'Chưa tải được ảnh đại diện.',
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
          : 'Chưa lưu được thông tin cá nhân.',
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
            Chỉnh sửa thông tin
          </button>
          {saved && (
            <p className="auth-success" role="status">
              Đã cập nhật thông tin cá nhân.
            </p>
          )}
        </>
      ) : (
        <form onSubmit={(event) => void save(event)}>
          <div className="form-field">
            <label htmlFor="account-avatar-input">Ảnh đại diện</label>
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
                  {uploading ? 'Đang tải ảnh…' : 'Chọn ảnh mới'}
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
                    Gỡ ảnh
                  </button>
                )}
              </div>
            </div>
            <p className="auth-hint">Hỗ trợ JPEG, PNG, WebP, tối đa 5 MB.</p>
          </div>
          <div className="form-field">
            <label htmlFor="account-full-name">Họ và tên</label>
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
            <label htmlFor="account-phone">Số điện thoại</label>
            <input
              id="account-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={draft.phone}
              disabled={saving}
              placeholder="Ví dụ: 0901234567"
              aria-describedby="account-phone-hint"
              onChange={(event) =>
                setDraft({ ...draft, phone: event.target.value })
              }
            />
            <p className="auth-hint" id="account-phone-hint">
              Có thể để trống. Số đã lưu có thể dùng để đăng nhập.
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
              {saving ? 'Đang lưu…' : 'Lưu thông tin'}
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
              Hủy
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export function AccountPage() {
  const user = useAuth().session?.user
  if (!user) return null
  const avatarSrc = user.avatarUrl ? imageUrl(user.avatarUrl) : null
  return (
    <section className="container account-page">
      <p className="eyebrow">THÔNG TIN CÁ NHÂN</p>
      <h1>Tài khoản của bạn</h1>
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
          <span className="account-role">{roleNames[user.role]}</span>
        </div>
        <dl className="account-details">
          <div>
            <dt>Email</dt>
            <dd>
              {user.email} <span className="verified-tag">Đã xác thực</span>
            </dd>
          </div>
          <div>
            <dt>Số điện thoại</dt>
            <dd>{user.phone ?? 'Chưa bổ sung số điện thoại'}</dd>
          </div>
          <div>
            <dt>Đăng nhập bằng mật khẩu</dt>
            <dd>{user.hasPassword ? 'Đã thiết lập' : 'Chưa thiết lập'}</dd>
          </div>
          <div>
            <dt>Đăng nhập Google</dt>
            <dd>{user.googleLinked ? 'Đã liên kết' : 'Chưa liên kết'}</dd>
          </div>
        </dl>
        <div className="account-bottom-controls">
          <EditAccountProfile
            key={user.id}
            name={user.name}
            phone={user.phone}
            avatarUrl={user.avatarUrl ?? null}
          />
          {user.hasPassword && <ChangePasswordForm key={`password:${user.id}`} />}
        </div>
      </div>
    </section>
  )
}
