import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { ChangePasswordForm } from '../features/auth/ChangePasswordForm'
import { roleNames } from '../features/auth/types'
import type { SessionInfo } from '../features/auth/types'

function EditAccountProfile({
  name,
  phone,
}: {
  name: string
  phone: string | null
}) {
  const auth = useAuth()
  const [draft, setDraft] = useState<{ name: string; phone: string } | null>(
    null,
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextName = draft?.name.trim()
    if (!draft || !nextName || saving) return

    setSaving(true)
    setError('')
    try {
      const result = await auth.post<{ session: SessionInfo }>(
        '/users/me',
        { name: nextName, phone: draft.phone },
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

  return (
    <div className="account-name-editor">
      {draft === null ? (
        <>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setDraft({ name, phone: phone ?? '' })
              setSaved(false)
            }}
          >
            SỬA THÔNG TIN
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
              disabled={
                saving ||
                !draft.name.trim() ||
                (draft.name.trim() === name &&
                  draft.phone.trim() === (phone ?? ''))
              }
            >
              {saving ? 'Đang lưu…' : 'Lưu thông tin'}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={saving}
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
  return (
    <section className="container account-page">
      <p className="eyebrow">THÔNG TIN CÁ NHÂN</p>
      <h1>Tài khoản của bạn</h1>
      <div className="account-card">
        <div className="account-avatar" aria-hidden="true">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2>{user.name}</h2>
          <span className="account-role">{roleNames[user.role]}</span>
        </div>
        <EditAccountProfile key={user.id} name={user.name} phone={user.phone} />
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
        {user.hasPassword && <ChangePasswordForm key={`password:${user.id}`} />}
        <div className="account-actions">
          {(user.role === 'CUSTOMER' || user.role === 'OWNER') && (
            <Link to="/owner-registration" className="button button-secondary">
              {user.role === 'OWNER'
                ? 'Đăng ký thêm cụm sân'
                : 'Đăng ký làm chủ sân'}
            </Link>
          )}
          {user.role === 'ADMIN' && (
            <Link
              to="/admin/owner-applications"
              className="button button-secondary"
            >
              Duyệt đăng ký chủ sân
            </Link>
          )}
          <Link to="/bookings" className="button button-primary">
            Đơn đặt của tôi
          </Link>
          <Link to="/venues" className="button button-primary">
            Khám phá sân
          </Link>
          <Link to="/forgot-password" className="button button-secondary">
            {user.hasPassword ? 'Quên mật khẩu' : 'Đặt mật khẩu qua email'}
          </Link>
          {user.role !== 'CUSTOMER' && (
            <Link to="/management" className="button button-secondary">
              Khu vực quản lý
            </Link>
          )}
          {user.role === 'ADMIN' && (
            <Link to="/admin/users" className="button button-secondary">
              Quản trị tài khoản
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
