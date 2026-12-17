import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { imageUrl } from '../features/venues/api'
import { usePreferences } from '../lib/preferences.context'

export function PreferenceControls() {
  const { theme, lang, toggleTheme, toggleLang, t } = usePreferences()
  return (
    <div className="pref-controls" aria-label={t('Tùy chọn hiển thị', 'Display preferences')}>
      <button
        type="button"
        className="pref-btn pref-lang-btn"
        onClick={toggleLang}
        aria-label={
          lang === 'vi' ? 'Chuyển sang tiếng Anh' : 'Switch to Vietnamese'
        }
        title={lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
      >
        {lang === 'vi' ? 'VI' : 'EN'}
      </button>
      <button
        type="button"
        className="pref-btn pref-theme-btn"
        onClick={toggleTheme}
        aria-label={
          theme === 'dark'
            ? t('Chuyển sang nền sáng', 'Switch to light mode')
            : t('Chuyển sang nền tối', 'Switch to dark mode')
        }
        title={
          theme === 'dark'
            ? t('Chế độ sáng', 'Light mode')
            : t('Chế độ tối', 'Dark mode')
        }
      >
        {theme === 'dark' ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        )}
      </button>
    </div>
  )
}

export function PublicLayout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const auth = useAuth()
  const { t, roleLabel } = usePreferences()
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
        error instanceof Error
          ? error.message
          : t('Không thể đăng xuất.', 'Unable to sign out.'),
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
        {t('Đến nội dung chính', 'Skip to main content')}
      </a>
      <header className="site-header">
        <div className="header-content container">
          <Link
            to="/venues"
            className="brand"
            aria-label={t('AdSpBooking — trang chủ', 'AdSpBooking — home')}
          >
            <span className="brand-mark" aria-hidden="true">
              A<span />
            </span>
            <span>
              AdSpBooking<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav aria-label={t('Điều hướng chính', 'Main navigation')}>
            <NavLink to="/venues" className="nav-link">
              {t('Khám phá sân', 'Explore')}
            </NavLink>
            <NavLink to="/bookings" className="nav-link">
              {t('Đơn đặt', 'Bookings')}
            </NavLink>
            {(!user || user.role === 'CUSTOMER') && (
              <NavLink to="/messages" className="nav-link">
                {t('Tin nhắn', 'Messages')}
              </NavLink>
            )}
          </nav>
          <div className="header-auth">
            <PreferenceControls />
            {auth.status === 'loading' ? (
              <span className="header-auth-status">
                {t('Đang kiểm tra…', 'Checking…')}
              </span>
            ) : user ? (
              <div className="avatar-menu" ref={menuRef}>
                <button
                  type="button"
                  className={`avatar-trigger ${menuOpen ? 'is-open' : ''}`}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={t(`Tài khoản ${user.name}`, `Account ${user.name}`)}
                  title={user.name}
                  onClick={() => setOpenPath(menuOpen ? null : pathname)}
                >
                  <span className="avatar-trigger-name">{user.name}</span>
                  <span className="avatar-circle" aria-hidden="true">
                    {avatarSrc ? <img src={avatarSrc} alt="" /> : initial}
                  </span>
                  <svg
                    className="avatar-caret"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path
                      d="m6 8 4 4 4-4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                {menuOpen && (
                  <div className="avatar-dropdown" role="menu">
                    <div className="avatar-dropdown-header">
                      <span
                        className="avatar-circle avatar-circle-lg"
                        aria-hidden="true"
                      >
                        {avatarSrc ? <img src={avatarSrc} alt="" /> : initial}
                      </span>
                      <div className="avatar-dropdown-user">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                        <small>{roleLabel(user.role)}</small>
                      </div>
                    </div>

                    <div className="avatar-dropdown-group">
                      <Link
                        to="/account"
                        className="avatar-dropdown-item"
                        role="menuitem"
                        onClick={() => setOpenPath(null)}
                      >
                        {t('Thông tin cá nhân', 'Profile')}
                      </Link>
                      <Link
                        to="/bookings"
                        className="avatar-dropdown-item"
                        role="menuitem"
                        onClick={() => setOpenPath(null)}
                      >
                        {t('Đơn đặt của tôi', 'My Bookings')}
                      </Link>
                      {user.role === 'CUSTOMER' && (
                        <Link
                          to="/messages"
                          className="avatar-dropdown-item"
                          role="menuitem"
                          onClick={() => setOpenPath(null)}
                        >
                          {t('Tin nhắn', 'Messages')}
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
                          {t('Quản lý sân', 'Venue Management')}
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
                            ? t('Đăng ký thêm cụm sân', 'Register Another Venue')
                            : t('Đăng ký làm chủ sân', 'Become a Venue Owner')}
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
                            {t('Phân quyền & tài khoản', 'Users & Roles')}
                          </Link>
                          <Link
                            to="/admin/owner-applications"
                            className="avatar-dropdown-item"
                            role="menuitem"
                            onClick={() => setOpenPath(null)}
                          >
                            {t('Duyệt đăng ký chủ sân', 'Owner Applications')}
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
                        {signingOut
                          ? t('Đang đăng xuất…', 'Signing out…')
                          : t('Đăng xuất', 'Sign Out')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="header-auth-link">
                  {t('Đăng nhập', 'Sign In')}
                </Link>
                <Link to="/register" className="button button-primary">
                  {t('Đăng ký', 'Sign Up')}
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
        <p>
          {t(
            'Tìm sân phù hợp. Giữ nhịp đam mê.',
            'Find the right court. Keep the rally going.',
          )}
        </p>
        <span>{t('Cầu lông · Việt Nam', 'Badminton · Vietnam')}</span>
        <address className="footer-support">
          <strong>{t('Liên hệ hỗ trợ', 'Support Contact')}</strong>
          <span>Quan Nguyen Vu</span>
          <span>
            {t('Điện thoại:', 'Phone:')}{' '}
            <a href="tel:+84931607660">0931607660</a>
          </span>
          <span>
            Email: <a href="mailto:quannv05aug@gmail.com">quannv05aug@gmail.com</a>
          </span>
          <span>
            {t('Địa chỉ:', 'Address:')} HCM-UTE 01 Võ Văn Ngân, Thủ Đức, TP.HCM
          </span>
        </address>
      </footer>
    </div>
  )
}
