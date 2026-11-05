import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { roleNames } from '../features/auth/types'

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
        <div className="account-actions">
          <Link to="/bookings" className="button button-primary">
            Đơn đặt của tôi
          </Link>
          <Link to="/venues" className="button button-primary">
            Khám phá sân
          </Link>
          <Link to="/forgot-password" className="button button-secondary">
            Đặt lại mật khẩu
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
