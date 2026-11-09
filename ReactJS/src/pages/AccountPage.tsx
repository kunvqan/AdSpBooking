import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { ChangePasswordForm } from '../features/auth/ChangePasswordForm'
import { roleNames } from '../features/auth/types'

function EditAccountName({ name }: { name: string }) {
  const auth = useAuth()
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextName = draft?.trim()
    if (!nextName || nextName === name || saving) return

    setSaving(true)
    setError('')
    try {
      await auth.post('/users/me', { name: nextName }, 'PATCH')
      await auth.refresh().catch(() => {})
      setDraft(null)
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa lưu được họ tên.')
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
              setDraft(name)
              setSaved(false)
            }}
          >
            Sửa họ tên
          </button>
          {saved && <p className="auth-success" role="status">Đã cập nhật họ tên.</p>}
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
              value={draft}
              disabled={saving}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div className="account-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={saving || draft.trim() === name || !draft.trim()}
            >
              {saving ? 'Đang lưu…' : 'Lưu họ tên'}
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
        <EditAccountName key={user.id} name={user.name} />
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
