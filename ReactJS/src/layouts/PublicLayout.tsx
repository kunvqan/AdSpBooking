import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { roleNames } from '../features/auth/types'
import { imageUrl } from '../features/venues/api'

export function PublicLayout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const auth = useAuth()
  const navigate = useNavigate()
  const user = auth.session?.user
  const [openPath, setOpenPath] = useState<string | null>(null)
  const menuOpen = openPath === pathname
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function logout() {
    setOpenPath(null)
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

  useEffect(() => {
    if (!menuOpen) return
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenPath(null)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenPath(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const initial = user?.name?.trim().charAt(0).toUpperCase() || 'U'
  const avatarSrc = user?.avatarUrl ? imageUrl(user.avatarUrl) : null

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
            {(!user || user.role === 'CUSTOMER') && (
              <NavLink to="/messages" className="nav-link">
                Tin nhắn
              </NavLink>
            )}
          </nav>
          <div className="header-auth">
            {auth.status === 'loading' ? (
              <span>Đang kiểm tra đăng nhập…</span>
            ) : user ? (
              <div className="avatar-menu" ref={menuRef}>
                <button
                  type="button"
                  className={`avatar-trigger ${menuOpen ? 'is-open' : ''}`}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={`Tài khoản ${user.name}`}
                  title={user.name}
                  onClick={() => setOpenPath(menuOpen ? null : pathname)}
                >
                  <span className="avatar-circle" aria-hidden="true">
                    {avatarSrc ? (
                      <img src={avatarSrc} alt="" />
                    ) : (
                      initial
                    )}
                  </span>
                  <svg
                    className="avatar-caret"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {menuOpen && (
                  <div className="avatar-dropdown" role="menu">
                    <div className="avatar-dropdown-header">
                      <span className="avatar-circle avatar-circle-lg" aria-hidden="true">
                        {avatarSrc ? <img src={avatarSrc} alt="" /> : initial}
                      </span>
                      <div className="avatar-dropdown-user">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                        <small>{roleNames[user.role]}</small>
                      </div>
                    </div>

                    <div className="avatar-dropdown-group">
                      <Link
                        to="/account"
                        className="avatar-dropdown-item"
                        role="menuitem"
                        onClick={() => setOpenPath(null)}
                      >
                        Thông tin cá nhân
                      </Link>
                      <Link
                        to="/bookings"
                        className="avatar-dropdown-item"
                        role="menuitem"
                        onClick={() => setOpenPath(null)}
                      >
                        Đơn đặt của tôi
                      </Link>
                      {user.role === 'CUSTOMER' && (
                        <Link
                          to="/messages"
                          className="avatar-dropdown-item"
                          role="menuitem"
                          onClick={() => setOpenPath(null)}
                        >
                          Tin nhắn
                        </Link>
                      )}
                    </div>

                    <div className="avatar-dropdown-group">
                      {user.role !== 'CUSTOMER' && (
                        <Link
                          to="/management"
                          className="avatar-dropdown-item"
                          role="menuitem"
                          onClick={() => setOpenPath(null)}
                        >
                          Quản lý sân
                        </Link>
                      )}
                      {(user.role === 'CUSTOMER' || user.role === 'OWNER') && (
                        <Link
                          to="/owner-registration"
                          className="avatar-dropdown-item"
                          role="menuitem"
                          onClick={() => setOpenPath(null)}
                        >
                          {user.role === 'OWNER'
                            ? 'Đăng ký thêm cụm sân'
                            : 'Đăng ký làm chủ sân'}
                        </Link>
                      )}
                      {user.role === 'ADMIN' && (
                        <>
                          <Link
                            to="/admin/users"
                            className="avatar-dropdown-item"
                            role="menuitem"
                            onClick={() => setOpenPath(null)}
                          >
                            Phân quyền &amp; tài khoản
                          </Link>
                          <Link
                            to="/admin/owner-applications"
                            className="avatar-dropdown-item"
                            role="menuitem"
                            onClick={() => setOpenPath(null)}
                          >
                            Duyệt đăng ký chủ sân
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="avatar-dropdown-group">
                      <button
                        type="button"
                        className="avatar-dropdown-item avatar-dropdown-danger"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={() => {
                          void logout()
                        }}
                      >
                        {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
          <span>
            Điện thoại: <a href="tel:+84931607660">0931607660</a>
          </span>
          <span>
            Email: <a href="mailto:quannv05aug@gmail.com">quannv05aug@gmail.com</a>
          </span>
          <span>Địa chỉ: HCM-UTE 01 Võ Văn Ngân, Thủ Đức, TP.HCM</span>
        </address>
      </footer>
    </div>
  )
}
