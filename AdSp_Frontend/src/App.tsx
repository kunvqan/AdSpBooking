import { useCallback, useEffect, useState } from 'react'
import { api, logout, restoreSession, type User } from './lib/api'
import { AuthPage } from './pages/AuthPage'
import { ApplyPage } from './pages/ApplyPage'
import { AdminPage } from './pages/AdminPage'
import { ManagePage } from './pages/ManagePage'
import { ProfilePage } from './pages/ProfilePage'
import { BookingPage } from './pages/BookingPage'
import { MyBookingsPage } from './pages/MyBookingsPage'
import './App.css'
import './Account.css'

type PublicVenue = { maCumSan: number; tenCumSan: string; diaChi: string; moTa: string | null; danhSachSan: { maSan: number; tenSan: string }[] }

function usePath() {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const handler = () => setPath(window.location.pathname)
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])
  const navigate = useCallback((next: string) => { window.history.pushState({}, '', next); setPath(next); window.scrollTo(0, 0) }, [])
  return { path, navigate }
}

function PublicPage({ navigate }: { navigate: (path: string) => void }) {
  const [venues, setVenues] = useState<PublicVenue[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { api<PublicVenue[]>('/venues').then(setVenues).catch((reason: Error) => setError(reason.message)) }, [])
  const filtered = venues.filter((venue) => `${venue.tenCumSan} ${venue.diaChi}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')))
  return <>
    <section className="hero"><div className="container hero-grid"><div>
      <span className="eyebrow">Đặt sân cầu lông trực tuyến</span>
      <h1>Tìm sân phù hợp.<br/><em>Chơi đúng giờ.</em></h1>
      <p>Khám phá các cơ sở đã được duyệt, chọn lịch chơi theo mốc 30 phút và xem giá ngay trên AdSpBooking.</p>
      <div className="hero-actions"><button className="button primary" onClick={() => document.getElementById('venues')?.scrollIntoView({ behavior: 'smooth' })}>Khám phá cơ sở <span>↗</span></button><button className="button ghost" onClick={() => navigate('/dang-ky-co-so')}>Đăng ký cơ sở sân</button></div>
    </div><div className="hero-panel" aria-label="Các bước đặt sân"><div className="panel-top"><span className="mini-brand">A</span><span>AdSpBooking</span><span className="panel-status">NỀN TẢNG WEB</span></div><div className="panel-line"><span>01</span><div><strong>Chọn cơ sở</strong><small>Tìm đúng địa điểm và sân chơi</small></div></div><div className="panel-line"><span>02</span><div><strong>Chọn lịch</strong><small>Kiểm tra khung giờ còn trống</small></div></div><div className="panel-line"><span>03</span><div><strong>Nhận sân</strong><small>Xuất trình vé tại quầy</small></div></div><div className="panel-bottom">Dành cho người chơi và chủ sân trên cùng một website.</div></div></div></section>
    <section className="container section" id="venues"><div className="section-heading"><div><span className="eyebrow">Cơ sở trên nền tảng</span><h2>Khám phá sân cầu lông</h2><p>Chỉ những cơ sở đã được duyệt và công khai mới xuất hiện ở đây.</p></div><input className="search" aria-label="Tìm cơ sở" placeholder="Tìm tên hoặc địa chỉ cơ sở…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      {error && <p className="notice error">{error}</p>}
      {!error && !filtered.length && <div className="empty"><strong>Chưa tìm thấy cơ sở phù hợp</strong><p>Hãy thử từ khóa khác hoặc quay lại sau khi có cơ sở mới công khai.</p></div>}
      <div className="venue-grid">{filtered.map((venue) => <article className="venue-card" key={venue.maCumSan}><div className="venue-visual"><span>🏸</span><small>{venue.danhSachSan.length} sân</small></div><div className="venue-content"><h3>{venue.tenCumSan}</h3><p>⌖ {venue.diaChi}</p><p className="venue-description">{venue.moTa || 'Thông tin chi tiết của cơ sở đang được cập nhật.'}</p><div className="venue-card-foot"><span className="status-pill good">Đang công khai</span><button className="button primary compact" onClick={() => navigate(`/co-so/${venue.maCumSan}`)}>Xem lịch →</button></div></div></article>)}</div>
    </section>
  </>
}

function App() {
  const { path, navigate } = usePath()
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => { restoreSession().then(setUser).finally(() => setReady(true)) }, [])
  const signOut = async () => { await logout(); setUser(null); navigate('/') }
  const needsProfile = Boolean(ready && user && !user.profileComplete)
  useEffect(() => {
    if (needsProfile && path !== '/hoan-thien-ho-so' && path !== '/ho-so') navigate('/hoan-thien-ho-so')
  }, [needsProfile, path, navigate])
  const venueMatch = /^\/co-so\/(\d+)$/.exec(path)

  return <div className="app-shell"><a className="skip-link" href="#main">Bỏ qua điều hướng</a><header className="site-header"><div className="container header-inner"><button className="brand" onClick={() => navigate('/')}><span className="brand-mark">A</span><span>AdSp<span className="brand-accent">Booking</span></span></button><nav aria-label="Điều hướng chính">{!needsProfile ? <><button className={path === '/' ? 'active' : ''} onClick={() => navigate('/')}>Tìm sân</button>{user ? <button className={path === '/don-cua-toi' ? 'active' : ''} onClick={() => navigate('/don-cua-toi')}>Đơn của tôi</button> : null}<button className={path === '/dang-ky-co-so' ? 'active' : ''} onClick={() => navigate('/dang-ky-co-so')}>Đăng ký cơ sở</button>{user ? <button className={path === '/quan-ly' ? 'active' : ''} onClick={() => navigate('/quan-ly')}>Quản lý cơ sở</button> : null}{user?.admin ? <button className={path === '/quan-tri' ? 'active' : ''} onClick={() => navigate('/quan-tri')}>Quản trị</button> : null}</> : <span className="profile-required">Hoàn thiện hồ sơ để tiếp tục</span>}</nav><div className="header-account">{user ? <><button className="account-trigger" aria-label={`Xem hồ sơ của ${user.hoTen}`} title="Xem hồ sơ" onClick={() => navigate('/ho-so')}><span className="account-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-3.6 3-5.5 7-5.5s6.5 1.9 7 5.5"/></svg></span><span className="account-name">{user.hoTen}</span></button><button className="button compact outline" onClick={() => void signOut()}>Đăng xuất</button></> : <button className="button compact primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button>}</div></div></header>
    <main id="main">{!ready ? <div className="container loading">Đang khôi phục phiên đăng nhập…</div> : needsProfile || path === '/hoan-thien-ho-so' || path === '/ho-so' ? <ProfilePage key={user?.id ?? 'guest'} user={user} onUser={setUser} navigate={navigate} completion={needsProfile || path === '/hoan-thien-ho-so'} /> : path === '/dang-nhap' || path === '/dang-ky' || path === '/quen-mat-khau' ? <AuthPage key={path} mode={path === '/dang-ky' ? 'register' : path === '/quen-mat-khau' ? 'reset' : 'login'} onUser={setUser} navigate={navigate} /> : path === '/dang-ky-co-so' ? <ApplyPage user={user} navigate={navigate} /> : path === '/quan-tri' ? <AdminPage user={user} navigate={navigate} /> : path === '/quan-ly' ? <ManagePage user={user} navigate={navigate} /> : path === '/don-cua-toi' ? <MyBookingsPage user={user} navigate={navigate} /> : venueMatch ? <BookingPage id={Number(venueMatch[1])} user={user} navigate={navigate} /> : <PublicPage navigate={navigate} />}</main>
    <footer className="site-footer"><div className="container footer-inner"><span><strong>AdSpBooking</strong> · Nền tảng đặt sân cầu lông</span><span>Khách hàng · Chủ sân · Nhân viên · Quản trị</span></div></footer>
  </div>
}

export default App
