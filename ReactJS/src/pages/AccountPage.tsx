import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { AuthField } from '../features/auth/AuthField'
import { roleNames } from '../features/auth/types'
import type { AuthUser, SessionInfo } from '../features/auth/types'

function ProfileForm({
  user,
  close,
  saved,
}: {
  user: AuthUser
  close: () => void
  saved: () => void
}) {
  const auth = useAuth()
  const [name, setName] = useState(user.name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (name.trim().length < 2) {
      setError('Họ tên cần từ 2 đến 100 ký tự.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const session = await auth.post<SessionInfo>(
        '/auth/profile',
        { name, phone },
        'PATCH',
      )
      auth.applySession(session)
      // Other tabs refresh their account details on the existing auth-change event.
      try {
        localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      } catch {
        /* Storage may be disabled. */
      }
      saved()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Chưa thể lưu thông tin cá nhân.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="account-form"
      onSubmit={submit}
      aria-label="Chỉnh sửa thông tin cá nhân"
    >
      <fieldset disabled={busy}>
        <AuthField
          id="profile-name"
          label="Họ và tên"
          value={name}
          change={setName}
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
        />
        <AuthField
          id="profile-phone"
          label="Số điện thoại"
          type="tel"
          value={phone}
          change={setPhone}
          maxLength={20}
          autoComplete="tel"
          placeholder="Ví dụ: 0901234567"
          aria-describedby="profile-phone-hint"
        />
        <p className="auth-hint" id="profile-phone-hint">
          Có thể để trống. Số điện thoại đã lưu có thể dùng để đăng nhập.
        </p>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <div className="account-form-actions">
          <button type="submit" className="button button-primary">
            {busy ? 'Đang lưu…' : 'Lưu thông tin'}
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={close}
          >
            Hủy
          </button>
        </div>
      </fieldset>
    </form>
  )
}

function PasswordForm() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (password !== confirmPassword) {
      setError('Nhập lại mật khẩu chưa khớp.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await auth.post<{ session: SessionInfo; message: string }>(
        '/auth/change-password',
        {
          currentPassword,
          password,
          confirmPassword,
        },
      )
      auth.applySession(result.session)
      setCurrentPassword('')
      setPassword('')
      setConfirmPassword('')
      try {
        sessionStorage.removeItem('adspbooking:reset')
        sessionStorage.removeItem('adspbooking:otp')
        localStorage.setItem('adspbooking:auth-change', String(Date.now()))
      } catch {
        /* Session invalidation is enforced by the server. */
      }
      navigate('/login', { replace: true, state: { notice: result.message } })
    } catch (cause) {
      setCurrentPassword('')
      setError(
        cause instanceof Error ? cause.message : 'Chưa thể đổi mật khẩu.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="account-form" onSubmit={submit} aria-label="Đổi mật khẩu">
      <p className="auth-hint">
        Mật khẩu mới từ 12 đến 128 ký tự. Sau khi đổi, bạn cần đăng nhập lại
        trên các thiết bị.
      </p>
      <fieldset disabled={busy}>
        <AuthField
          id="account-current-password"
          label="Mật khẩu hiện tại"
          type="password"
          value={currentPassword}
          change={setCurrentPassword}
          required
          maxLength={128}
          autoComplete="current-password"
        />
        <AuthField
          id="account-new-password"
          label="Mật khẩu mới"
          type="password"
          value={password}
          change={setPassword}
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
        />
        <AuthField
          id="account-confirm-password"
          label="Nhập lại mật khẩu mới"
          type="password"
          value={confirmPassword}
          change={setConfirmPassword}
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
        />
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <div className="account-form-actions">
          <button type="submit" className="button button-primary">
            {busy ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}
          </button>
          <Link to="/forgot-password" className="button button-secondary">
            Quên mật khẩu?
          </Link>
        </div>
      </fieldset>
    </form>
  )
}

export function AccountPage() {
  const user = useAuth().session?.user
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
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
        <section className="account-section" aria-labelledby="profile-heading">
          <h2 id="profile-heading">Thông tin cá nhân</h2>
          {notice && (
            <p className="auth-success" role="status">
              {notice}
            </p>
          )}
          {editing ? (
            <ProfileForm
              key={user.id}
              user={user}
              close={() => setEditing(false)}
              saved={() => {
                setEditing(false)
                setNotice('Đã cập nhật thông tin cá nhân.')
              }}
            />
          ) : (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setNotice('')
                setEditing(true)
              }}
            >
              Chỉnh sửa họ tên và số điện thoại
            </button>
          )}
        </section>
        <section className="account-section" aria-labelledby="password-heading">
          <h2 id="password-heading">Bảo mật tài khoản</h2>
          {user.hasPassword ? (
            <PasswordForm />
          ) : (
            <>
              <p className="auth-hint">
                Tài khoản chưa có mật khẩu. Bạn có thể thiết lập mật khẩu bằng
                cách xác thực email.
              </p>
              <Link to="/forgot-password" className="button button-secondary">
                Thiết lập mật khẩu qua email
              </Link>
            </>
          )}
        </section>
        <div className="account-actions">
          <Link to="/bookings" className="button button-primary">
            Đơn đặt của tôi
          </Link>
          <Link to="/venues" className="button button-primary">
            Khám phá sân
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
