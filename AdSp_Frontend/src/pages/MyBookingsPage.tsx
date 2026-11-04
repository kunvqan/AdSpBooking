import { useEffect, useState } from 'react'
import { api, type User } from '../lib/api'

type Order = { maDon: number; trangThai: string; tongTien: string; hanGiuCho: string; cumSan: { tenCumSan: string; diaChi: string } | null; chiTietDatSan: { batDau: string; ketThuc: string; trangThai: string; san: { tenSan: string } }[] }
const money = (value: string) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value))
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const status: Record<string, string> = { CHO_THANH_TOAN: 'Chờ thanh toán', HET_HAN: 'Hết hạn', DA_HUY: 'Đã hủy', DA_XAC_NHAN: 'Đã xác nhận' }

export function MyBookingsPage({ user, navigate }: { user: User | null; navigate: (path: string) => void }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  useEffect(() => { if (!user) return; let active = true; api<Order[]>('/bookings/mine').then((data) => { if (active) setOrders(data) }).catch((reason: Error) => { if (active) setError(reason.message) }); return () => { active = false } }, [user])
  if (!user) return <div className="container section empty"><h2>Đăng nhập để xem đơn của bạn</h2><button className="button primary" onClick={() => navigate('/dang-nhap')}>Đăng nhập</button></div>
  const cancel = async (id: number) => {
    setBusy(id); setError('')
    try { await api(`/bookings/${id}/cancel-hold`, 'POST'); setOrders(await api<Order[]>('/bookings/mine')) }
    catch (reason) { setError((reason as Error).message) }
    finally { setBusy(null) }
  }
  return <div className="container section my-bookings"><span className="eyebrow">Tài khoản người chơi</span><h1>Đơn của tôi</h1><p className="lead">Theo dõi lịch đã giữ tại từng cơ sở. Đơn chờ được giữ tối đa 10 phút.</p>{error && <p className="notice error" role="alert">{error}</p>}{!orders.length && <div className="empty"><h2>Chưa có đơn đặt sân</h2><p>Khám phá các cơ sở đang mở lịch để chọn buổi chơi đầu tiên.</p><button className="button primary" onClick={() => navigate('/')}>Tìm sân</button></div>}{orders.map((order) => <article className="surface booking-order" key={order.maDon}><div><span className="eyebrow">Đơn #{order.maDon}</span><h2>{order.cumSan?.tenCumSan || 'Cơ sở'}</h2><p>{order.cumSan?.diaChi}</p>{order.chiTietDatSan.map((session) => <p key={session.batDau}><strong>{session.san.tenSan}</strong> · {date(session.batDau)} – {date(session.ketThuc)}</p>)}</div><div className="booking-order-side"><span className={`status-pill ${order.trangThai === 'CHO_THANH_TOAN' ? '' : 'bad'}`}>{status[order.trangThai] || order.trangThai}</span><strong>{money(order.tongTien)}</strong>{order.trangThai === 'CHO_THANH_TOAN' && <><small>Giữ đến {date(order.hanGiuCho)}</small><button className="button outline compact" disabled={busy === order.maDon} onClick={() => void cancel(order.maDon)}>Hủy giữ chỗ</button></>}</div></article>)}</div>
}
