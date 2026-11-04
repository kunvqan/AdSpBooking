import { useEffect, useState, type FormEvent } from 'react'
import { api, type User, type Venue } from '../lib/api'

type Court = { maSan: number; tenSan: string; trangThai: string; chatLieu: string | null }
type Hours = { thuTrongTuan: number; gioMo: string; gioDong: string }
type Detail = { maCumSan: number; tenCumSan: string; diaChi: string; soDienThoai: string | null; congKhai: boolean; danhSachSan: Court[]; gioHoatDong: { thuTrongTuan: number; gioMo: string; gioDong: string }[]; chinhSachHuy: { baoTruocPhut: number; tyLeHoan: string }[] }
type Order = { maDon: number; tenLienHe: string; soDienThoaiLienHe: string; ngayTao: string; trangThai: string; tongTien: string; chiTietDatSan: { maChiTiet: number; batDau: string; ketThuc: string; trangThai: string; san: { tenSan: string } }[] }
type Customer = { hoTen: string; soDienThoai: string; soDon: number; donGanNhat: string }
type Staff = { maTaiKhoan: number; vaiTroCoSo: string; hoatDong: boolean; quyen: { maQuyen: string }[]; taiKhoan: { hoTen: string; soDienThoai: string } }
type CalendarCourt = { maSan: number; tenSan: string; trangThai: string; slot: { batDau: string; trangThai: string }[] }
type Tab = 'overview' | 'calendar' | 'orders' | 'customers' | 'config' | 'staff' | 'checkin' | 'reports'

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Tổng quan', icon: '◫' }, { id: 'calendar', label: 'Lịch sân', icon: '▦' },
  { id: 'orders', label: 'Đơn đặt', icon: '▤' }, { id: 'customers', label: 'Khách tại cơ sở', icon: '♧' },
  { id: 'checkin', label: 'Check-in', icon: '◉' }, { id: 'config', label: 'Cấu hình', icon: '⚙' },
  { id: 'staff', label: 'Nhân viên', icon: '♙' }, { id: 'reports', label: 'Báo cáo', icon: '▥' },
]
const days = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']
const rights = [
  ['LICH_XEM', 'Xem lịch'], ['DON_XEM', 'Xem đơn/khách'], ['POS', 'Thu ngân POS'],
  ['CHECK_IN', 'Check-in'], ['GIA_SUA', 'Sửa giá'], ['BAO_CAO_XEM', 'Xem báo cáo'], ['TAI_CHINH_XEM', 'Xem tài chính'],
]
const money = (value: string | number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value))
const dateTime = (value: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
const timeOnly = (value: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
const dbTime = (value: string) => value.slice(11, 16)
const today = new Date()

export function ManagePage({ user, navigate }: { user: User | null; navigate: (path: string) => void }) {
  const [venues, setVenues] = useState<Venue[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [rows, setRows] = useState<unknown[]>([])
  const [date, setDate] = useState(today.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }))
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const venue = venues.find((item) => item.maCumSan === selected)
  const owner = venue?.vaiTroCoSo === 'CHU_SAN'
  const can = (right: string) => owner || Boolean(venue?.quyen.includes(right))
  const selectVenue = (id: number) => { setRows([]); setDetail(null); setError(''); setMessage(''); setSelected(id); setTab('overview') }
  const selectTab = (next: Tab) => { setRows([]); setError(''); setTab(next) }

  useEffect(() => {
    if (!user) return
    let active = true
    api<Venue[]>('/managed/venues').then((data) => { if (active) { setVenues(data); setSelected((current) => current && data.some((v) => v.maCumSan === current) ? current : data[0]?.maCumSan ?? null) } }).catch((reason: Error) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [user])
  useEffect(() => {
    if (!selected) return
    let active = true
    api<Detail>(`/managed/venues/${selected}`).then((data) => { if (active) setDetail(data) }).catch((reason: Error) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [selected])
  useEffect(() => {
    if (!selected) return
    let active = true
    const suffix = tab === 'calendar' ? `calendar?date=${date}` : tab === 'orders' ? 'orders' : tab === 'customers' ? 'customers' : tab === 'staff' && owner ? 'staff' : null
    if (suffix) api<unknown[]>(`/managed/venues/${selected}/${suffix}`).then((data) => { if (active) setRows(data) }).catch((reason: Error) => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [selected, tab, date, owner])
  const action = async (work: () => Promise<unknown>, success: string) => {
    setBusy(true); setError(''); setMessage('')
    try {
      await work(); setMessage(success)
      if (selected) {
        setDetail(await api<Detail>(`/managed/venues/${selected}`))
        setVenues(await api<Venue[]>('/managed/venues'))
        if (tab === 'staff' && owner) setRows(await api<Staff[]>(`/managed/venues/${selected}/staff`))
      }
    } catch (reason) { setError((reason as Error).message) }
    finally { setBusy(false) }
  }
  if (!user) return <div className="container section empty"><h2>Cần đăng nhập để quản lý cơ sở</h2><button className="button primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button></div>
  if (!venues.length && !selected) return <div className="container section empty"><h2>Bạn chưa được phân công cơ sở</h2><p>Đăng ký cơ sở mới hoặc nhờ chủ sân thêm số điện thoại của bạn vào nhân viên.</p><button className="button primary" onClick={() => navigate('/dang-ky-co-so')}>Đăng ký cơ sở</button></div>
  return <div className="dashboard container"><aside className="dashboard-sidebar"><div className="sidebar-title">KHÔNG GIAN QUẢN LÝ</div><label className="venue-selector">Cơ sở đang quản lý<select value={selected ?? ''} onChange={(event) => selectVenue(Number(event.target.value))}>{venues.map((item) => <option value={item.maCumSan} key={item.maCumSan}>{item.tenCumSan}</option>)}</select></label><div className="sidebar-address">{venue?.diaChi}</div><div className="sidebar-divider"/><nav aria-label="Chức năng quản lý cơ sở">{tabs.filter((item) => item.id !== 'config' && item.id !== 'staff' || owner).map((item) => <button key={item.id} className={tab === item.id ? 'selected' : ''} onClick={() => selectTab(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav><div className="sidebar-foot"><span className={`status-pill ${venue?.congKhai ? 'good' : ''}`}>{venue?.congKhai ? 'Đang công khai' : 'Chưa công khai'}</span><small>{owner ? 'Quyền chủ sân' : 'Quyền nhân viên'}</small></div></aside><div className="dashboard-main"><div className="dashboard-heading"><div><span className="eyebrow">{venue?.tenCumSan}</span><h1>{tabs.find((item) => item.id === tab)?.label}</h1><p>{venue?.diaChi}</p></div><span className="heading-date">{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'Asia/Ho_Chi_Minh' }).format(today)}</span></div>{error && <p className="notice error">{error}</p>}{message && <p className="notice success">{message}</p>}
    {tab === 'overview' && <Overview detail={detail} venue={venue} navigateTab={selectTab} />}
    {tab === 'calendar' && <Calendar rows={rows as CalendarCourt[]} date={date} setDate={setDate} allowed={can('LICH_XEM')} />}
    {tab === 'orders' && <Orders rows={rows as Order[]} allowed={can('DON_XEM')} />}
    {tab === 'customers' && <Customers rows={rows as Customer[]} allowed={can('DON_XEM')} />}
    {tab === 'config' && owner && selected && detail && <Configuration key={selected} id={selected} detail={detail} busy={busy} action={action} />}
    {tab === 'staff' && owner && selected && <StaffPanel id={selected} rows={rows as Staff[]} busy={busy} action={action} />}
    {tab === 'checkin' && <ComingSoon title="Check-in tại quầy" description="Nhân viên sẽ nhập mã vé, đối chiếu khách và xác nhận nhận sân ngay trên web. Chức năng được nối sau luồng đặt sân và cấp vé." />}
    {tab === 'reports' && <ComingSoon title="Báo cáo theo cơ sở" description="Doanh thu, khoản đối soát và tỷ lệ lấp đầy sẽ được kết nối sau khi luồng đặt sân và thanh toán hoạt động." />}
  </div></div>
}

function ComingSoon({ title, description }: { title: string; description: string }) { return <div className="empty"><span className="empty-icon">◇</span><h2>{title}</h2><p>{description}</p></div> }

function Overview({ detail, venue, navigateTab }: { detail: Detail | null; venue: Venue | undefined; navigateTab: (tab: Tab) => void }) {
  return <><div className="metric-grid"><div className="metric-card"><span>Sân con</span><strong>{detail?.danhSachSan.length ?? '—'}</strong><small>Trong cơ sở này</small></div><div className="metric-card"><span>Ngày mở cửa</span><strong>{detail?.gioHoatDong.length ?? '—'}</strong><small>Trong tuần</small></div><div className="metric-card"><span>Trạng thái</span><strong className="metric-state">{venue?.congKhai ? 'Công khai' : 'Bản nháp'}</strong><small>{venue?.congKhai ? 'Khách có thể tìm thấy' : 'Cần hoàn tất cấu hình'}</small></div></div><div className="split-panels"><div className="surface"><h2>Bắt đầu vận hành</h2><p>Quản lý lịch và đơn của cơ sở đang chọn. Tất cả dữ liệu được giới hạn theo quyền tại backend.</p><div className="quick-links"><button onClick={() => navigateTab('calendar')}>Xem lịch sân <span>↗</span></button><button onClick={() => navigateTab('orders')}>Xem đơn đặt <span>↗</span></button>{venue?.vaiTroCoSo === 'CHU_SAN' && <button onClick={() => navigateTab('config')}>Hoàn tất cấu hình <span>↗</span></button>}</div></div><div className="surface soft"><h2>Quyền truy cập</h2><p>{venue?.vaiTroCoSo === 'CHU_SAN' ? 'Bạn là chủ sở hữu chính của cơ sở này. Bạn có thể cấu hình, công khai và phân công nhân viên.' : 'Bạn là nhân viên. Các chức năng hiện có phụ thuộc quyền mà chủ sân đã cấp.'}</p><div className="tag-row">{venue?.vaiTroCoSo === 'CHU_SAN' ? <span className="status-pill good">Toàn quyền cơ sở</span> : venue?.quyen.map((right) => <span className="status-pill" key={right}>{right}</span>)}</div></div></div></>
}

function Calendar({ rows, date, setDate, allowed }: { rows: CalendarCourt[]; date: string; setDate: (date: string) => void; allowed: boolean }) {
  if (!allowed) return <div className="empty">Bạn chưa được cấp quyền xem lịch sân.</div>
  return <div className="surface"><div className="surface-heading"><div><h2>Lịch theo sân</h2><p>Các ô đã có trạng thái được hiển thị theo ngày đã chọn.</p></div><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>{!rows.length && <div className="empty compact-empty">Cơ sở chưa có sân con.</div>}{rows.map((court) => <div className="court-row" key={court.maSan}><div><strong>{court.tenSan}</strong><small>{court.trangThai}</small></div><div className="slot-list">{court.slot.length ? court.slot.map((slot) => <span className={`slot ${slot.trangThai === 'TRONG' ? 'free' : slot.trangThai === 'BAO_TRI' ? 'closed' : 'booked'}`} key={slot.batDau}>{timeOnly(slot.batDau)} · {slot.trangThai}</span>) : <span className="muted">Chưa có ô lịch được tạo cho ngày này.</span>}</div></div>)}</div>
}

function Orders({ rows, allowed }: { rows: Order[]; allowed: boolean }) { if (!allowed) return <div className="empty">Bạn chưa được cấp quyền xem đơn.</div>; return <div className="surface"><h2>Đơn đặt tại cơ sở</h2><p>Thông tin khách chỉ được lấy từ đơn của cơ sở đang chọn.</p>{!rows.length && <div className="empty compact-empty">Chưa có đơn đặt tại cơ sở này.</div>}{rows.map((order) => <div className="order-row" key={order.maDon}><div><strong>Đơn #{order.maDon} · {order.tenLienHe}</strong><small>{order.soDienThoaiLienHe} · {dateTime(order.ngayTao)}</small><small>{order.chiTietDatSan.map((item) => `${item.san.tenSan} ${dateTime(item.batDau)}`).join(' · ')}</small></div><div className="order-right"><strong>{money(order.tongTien)}</strong><span className="status-pill">{order.trangThai}</span></div></div>)}</div> }

function Customers({ rows, allowed }: { rows: Customer[]; allowed: boolean }) { if (!allowed) return <div className="empty">Bạn chưa được cấp quyền xem khách theo đơn.</div>; return <div className="surface"><h2>Khách từng đặt tại cơ sở</h2><p>Danh sách này tổng hợp liên hệ trên đơn của cơ sở; không bao gồm đơn của khách ở nơi khác.</p>{!rows.length && <div className="empty compact-empty">Chưa có khách đặt sân tại cơ sở này.</div>}{rows.map((customer) => <div className="list-card" key={customer.soDienThoai}><div><strong>{customer.hoTen}</strong><small>{customer.soDienThoai} · Gần nhất {dateTime(customer.donGanNhat)}</small></div><span className="status-pill">{customer.soDon} đơn</span></div>)}</div> }

function Configuration({ id, detail, busy, action }: { id: number; detail: Detail; busy: boolean; action: (work: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [courtName, setCourtName] = useState('')
  const [hours, setHours] = useState<Hours[]>(detail.gioHoatDong.map((row) => ({ thuTrongTuan: row.thuTrongTuan, gioMo: dbTime(row.gioMo), gioDong: dbTime(row.gioDong) })))
  const [priceCourt, setPriceCourt] = useState(detail.danhSachSan[0]?.maSan ?? 0)
  const [priceDay, setPriceDay] = useState(1)
  const [priceFrom, setPriceFrom] = useState('06:00')
  const [priceTo, setPriceTo] = useState('23:00')
  const [price, setPrice] = useState('')
  const [before, setBefore] = useState('1440')
  const [rate, setRate] = useState('1')
  const [readiness, setReadiness] = useState<{ ready: boolean; missing: string[] } | null>(null)
  useEffect(() => { api<{ ready: boolean; missing: string[] }>(`/managed/venues/${id}/readiness`).then(setReadiness).catch(() => setReadiness(null)) }, [id, detail])
  const save = (event: FormEvent, work: () => Promise<unknown>, message: string) => { event.preventDefault(); void action(work, message) }
  const toggleDay = (day: number) => setHours((current) => current.some((row) => row.thuTrongTuan === day) ? current.filter((row) => row.thuTrongTuan !== day) : [...current, { thuTrongTuan: day, gioMo: '06:00', gioDong: '23:00' }])
  const changeHour = (day: number, key: 'gioMo' | 'gioDong', value: string) => setHours((current) => current.map((row) => row.thuTrongTuan === day ? { ...row, [key]: value } : row))
  return <div className="config-grid"><div className="surface span-two"><div className="surface-heading"><div><h2>Mức sẵn sàng công khai</h2><p>Admin đã duyệt; bạn chủ động hoàn tất cấu hình rồi đưa cơ sở lên trang tìm kiếm.</p></div><span className={`status-pill ${detail.congKhai ? 'good' : ''}`}>{detail.congKhai ? 'Đang công khai' : 'Chưa công khai'}</span></div>{readiness && <div className="readiness">{readiness.ready ? <p className="notice success">Đã đủ cấu hình để công khai.</p> : <><strong>Cần hoàn thiện</strong><ul>{readiness.missing.slice(0, 8).map((item) => <li key={item}>{item}</li>)}</ul>{readiness.missing.length > 8 && <small>Và {readiness.missing.length - 8} mục khác.</small>}</>}</div>}<button disabled={busy} className={`button ${detail.congKhai ? 'outline' : 'primary'}`} onClick={() => void action(() => api(`/managed/venues/${id}/publication`, 'PATCH', { congKhai: !detail.congKhai }), detail.congKhai ? 'Đã ẩn cơ sở khỏi tìm kiếm.' : 'Cơ sở đã được công khai.')}>{detail.congKhai ? 'Ẩn cơ sở' : 'Công khai cơ sở'}</button></div>
    <form className="surface" onSubmit={(event) => save(event, () => api(`/managed/venues/${id}/courts`, 'POST', { tenSan: courtName }), 'Đã thêm sân con.')}><h2>Sân con</h2><p>{detail.danhSachSan.map((court) => court.tenSan).join(' · ') || 'Chưa có sân con.'}</p><label>Tên sân<input value={courtName} onChange={(event) => setCourtName(event.target.value)} required placeholder="Sân 1" /></label><button disabled={busy} className="button primary">Thêm sân</button></form>
    <form className="surface" onSubmit={(event) => save(event, () => api(`/managed/venues/${id}/cancellation-policy`, 'POST', { baoTruocPhut: Number(before), tyLeHoan: Number(rate) }), 'Đã lưu phiên bản chính sách hủy.')}><h2>Chính sách hủy</h2><p>Phiên bản mới áp dụng cho các đơn được tạo sau đó.</p><label>Báo trước (phút)<input type="number" min="0" value={before} onChange={(event) => setBefore(event.target.value)} /></label><label>Tỷ lệ hoàn (0–1)<input type="number" min="0" max="1" step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} /></label><button disabled={busy} className="button primary">Lưu chính sách</button></form>
    <form className="surface span-two" onSubmit={(event) => save(event, () => api(`/managed/venues/${id}/hours`, 'POST', { gioHoatDong: hours }), 'Đã lưu giờ hoạt động.')}><h2>Giờ hoạt động</h2><p>Chọn ngày mở cửa và giờ theo mốc 30 phút.</p><div className="hours-grid">{days.map((day, index) => { const row = hours.find((value) => value.thuTrongTuan === index); return <div key={day} className="hours-row"><label className="check-label"><input type="checkbox" checked={Boolean(row)} onChange={() => toggleDay(index)} />{day}</label>{row && <><input type="time" step={1800} value={row.gioMo} onChange={(event) => changeHour(index, 'gioMo', event.target.value)} /><span>đến</span><input type="time" step={1800} value={row.gioDong} onChange={(event) => changeHour(index, 'gioDong', event.target.value)} /></>}</div> })}</div><button disabled={busy} className="button primary">Lưu giờ hoạt động</button></form>
    <form className="surface span-two" onSubmit={(event) => save(event, () => api(`/managed/venues/${id}/prices`, 'POST', { maSan: priceCourt || detail.danhSachSan[0]?.maSan, thuTrongTuan: priceDay, gioBatDau: priceFrom, gioKetThuc: priceTo, donGiaGio: Number(price) }), 'Đã thêm khung giá.')}><h2>Giá theo sân và ngày</h2><p>Đơn giá theo giờ; hệ thống sẽ quy đổi theo block 30 phút khi triển khai đặt sân. Khung giá không được chồng lấn.</p><div className="form-row"><label>Sân<select value={priceCourt || detail.danhSachSan[0]?.maSan || ''} onChange={(event) => setPriceCourt(Number(event.target.value))}>{detail.danhSachSan.map((court) => <option key={court.maSan} value={court.maSan}>{court.tenSan}</option>)}</select></label><label>Ngày<select value={priceDay} onChange={(event) => setPriceDay(Number(event.target.value))}>{days.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label><label>Bắt đầu<input type="time" step={1800} value={priceFrom} onChange={(event) => setPriceFrom(event.target.value)} /></label><label>Kết thúc<input type="time" step={1800} value={priceTo} onChange={(event) => setPriceTo(event.target.value)} /></label><label>VND/giờ<input type="number" min="1" value={price} onChange={(event) => setPrice(event.target.value)} required placeholder="80000" /></label></div><button disabled={busy || !detail.danhSachSan.length} className="button primary">Thêm khung giá</button></form>
  </div>
}

function StaffPanel({ id, rows, busy, action }: { id: number; rows: Staff[]; busy: boolean; action: (work: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [phone, setPhone] = useState('')
  const [selectedRights, setSelectedRights] = useState(['LICH_XEM', 'DON_XEM'])
  const toggle = (right: string) => setSelectedRights((current) => current.includes(right) ? current.filter((item) => item !== right) : [...current, right])
  const submit = (event: FormEvent) => { event.preventDefault(); void action(() => api(`/managed/venues/${id}/staff`, 'POST', { soDienThoai: phone, quyen: selectedRights }), 'Đã phân công nhân viên.') }
  return <div className="config-grid"><form className="surface" onSubmit={submit}><h2>Phân công nhân viên</h2><p>Nhân viên phải có tài khoản đã đăng ký. Quyền xem lịch và đơn được cấp mặc định tại cơ sở này.</p><label>Số điện thoại tài khoản<input required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0901234567" /></label><div className="rights-grid">{rights.map(([key, label]) => <label key={key} className="check-label"><input type="checkbox" checked={selectedRights.includes(key)} disabled={key === 'LICH_XEM' || key === 'DON_XEM'} onChange={() => toggle(key)} />{label}</label>)}</div><button disabled={busy || !selectedRights.length} className="button primary">Gán nhân viên</button></form><div className="surface"><h2>Nhân sự cơ sở</h2>{!rows.length && <p className="muted">Chưa có phân công.</p>}{rows.map((member) => <div className="staff-row" key={member.maTaiKhoan}><div><strong>{member.taiKhoan.hoTen}</strong><small>{member.taiKhoan.soDienThoai} · {member.vaiTroCoSo === 'CHU_SAN' ? 'Chủ sân' : 'Nhân viên'}</small><small>{member.quyen.map((right) => right.maQuyen).join(', ')}</small></div>{member.vaiTroCoSo !== 'CHU_SAN' && <button className="text-button" disabled={busy || !member.hoatDong} onClick={() => void action(() => api(`/managed/venues/${id}/staff/${member.maTaiKhoan}/revoke`, 'PATCH'), 'Đã thu hồi quyền nhân viên.')}>{member.hoatDong ? 'Thu hồi' : 'Đã thu hồi'}</button>}</div>)}</div></div>
}
