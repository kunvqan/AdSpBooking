import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'

export function PublicLayout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const auth = useAuth()
  const navigate = useNavigate()
  const user = auth.session?.user
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  async function logout() {
    setSigningOut(true)
    setLogoutError('')
    // Leave protected routes before clearing authentication, so their redirect
    // cannot race with the destination chosen for signing out.
    navigate('/venues', { replace: true })
    try {
      await auth.logout()
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Không thể đăng xuất.',
      )
    } finally {
      setSigningOut(false)
    }
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div
      className={`app-shell${/^\/venues\/[^/]+\/booking\/?$/.test(pathname) ? '' : ' site-theme'}`}
    >
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      <header className="site-header">
        <div className="header-content container">
          <Link
            to="/venues"
            className="brand"
            aria-label="AdSpBooking — trang chủ"
          >
            <span className="brand-mark" aria-hidden="true">
              A<span />
            </span>
            <span>
              AdSpBooking<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav aria-label="Điều hướng chính">
            <NavLink to="/venues" className="nav-link">
              Khám phá sân
            </NavLink>
            <NavLink to="/bookings" className="nav-link">
              Đơn đặt
            </NavLink>
            {(!user || user.role === 'CUSTOMER') && <NavLink to="/messages" className="nav-link">Tin nhắn</NavLink>}
          </nav>
          <div className="header-auth">
            {auth.status === 'loading' ? (
              <span>Đang kiểm tra đăng nhập…</span>
            ) : user ? (
              <>
                {user.role !== 'CUSTOMER' && (
                  <Link to="/management" className="header-auth-link">
                    Quản lý sân
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link to="/admin/users" className="header-auth-link">
                    Phân quyền
                  </Link>
                )}
                <Link
                  to="/account"
                  className="header-auth-name"
                  title={user.name}
                >
                  {user.name}
                </Link>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={signingOut}
                  onClick={() => {
                    void logout()
                  }}
                >
                  {signingOut ? 'Đang thoát…' : 'Đăng xuất'}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="header-auth-link">
                  Đăng nhập
                </Link>
                <Link to="/register" className="button button-primary">
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
        {logoutError && (
          <p className="header-auth-error" role="alert">
            {logoutError}
          </p>
        )}
      </header>
      <main id="main-content" className="main-content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer container">
        <Link to="/venues" className="footer-brand">
          AdSpBooking<span>.</span>
        </Link>
        <p>Tìm sân phù hợp. Giữ nhịp đam mê.</p>
        <span>Cầu lông · Việt Nam</span>
        <address className="footer-support">
          <strong>Liên hệ hỗ trợ</strong>
          <span>Quan Nguyen Vu</span>
          <span>Điện thoại: <a href="tel:+84931607660">0931607660</a></span>
          <span>Email: <a href="mailto:quannv05aug@gmail.com">quannv05aug@gmail.com</a></span>
          <span>Địa chỉ: HCM-UTE 01 Võ Văn Ngân, Thủ Đức, TP.HCM</span>
        </address>
      </footer>
    </div>
  )
}
