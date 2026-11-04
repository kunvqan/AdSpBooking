import { useEffect, useState } from 'react'
import { api, type User } from '../lib/api'

type Block = { start: string; end: string; status: string; price: number | null }
type Court = { maSan: number; tenSan: string; blocks: Block[] }
type Availability = { venue: { maCumSan: number; tenCumSan: string; diaChi: string }; date: string; serverTime: string; courts: Court[] }
type Quote = { venue: { tenCumSan: string }; court: { tenSan: string }; date: string; start: string; end: string; durationMinutes: number; blocks: { start: string; end: string; price: number }[]; total: number }
type Selection = { courtId: number; start: string }
const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
const statusText: Record<string, string> = { TRONG: 'Còn trống', DANG_GIU: 'Đang giữ', DA_DAT: 'Đã đặt', BAO_TRI: 'Bảo trì', DA_QUA: 'Đã qua', CHUA_CO_GIA: 'Chưa mở bán' }

export function BookingPage({ id, user, navigate }: { id: number; user: User | null; navigate: (path: string) => void }) {
  const [date, setDate] = useState(today)
  const [duration, setDuration] = useState(60)
  const [data, setData] = useState<Availability | null>(null)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    api<Availability>(`/venues/${id}/availability?date=${date}`).then((result) => { if (active) { setData(result); setError('') } }).catch((reason: Error) => { if (active) { setError(reason.message); setData(null) } })
    return () => { active = false }
  }, [id, date])
  useEffect(() => {
    if (!selected) return
    let active = true
    api<Quote>('/booking/quote', 'POST', { maCumSan: id, maSan: selected.courtId, date, start: selected.start, durationMinutes: duration }).then((result) => { if (active) { setQuote(result); setError('') } }).catch((reason: Error) => { if (active) { setQuote(null); setError(reason.message) } })
    return () => { active = false }
  }, [id, date, duration, selected])
  const changeDuration = (value: number) => { setDuration(value); setSelected(null); setQuote(null) }
  const changeDate = (value: string) => { setDate(value); setSelected(null); setQuote(null); setData(null) }
  const canSelect = (court: Court, start: string) => {
    const index = court.blocks.findIndex((block) => block.start === start)
    return index >= 0 && Array.from({ length: duration / 30 }, (_, offset) => court.blocks[index + offset]).every((block, offset) => block?.status === 'TRONG' && (offset === 0 || court.blocks[index + offset - 1]?.end === block.start))
  }
  const hold = async () => {
    if (!selected || !quote) return
    if (!user) { navigate('/dang-nhap'); return }
    if (!user.profileComplete) { navigate('/hoan-thien-ho-so'); return }
    setBusy(true); setError('')
    try {
      await api('/booking/hold', 'POST', { maCumSan: id, maSan: selected.courtId, date, start: selected.start, durationMinutes: duration, maYeuCauTao: crypto.randomUUID() })
      navigate('/don-cua-toi')
    } catch (reason) {
      setError((reason as Error).message)
      try { setData(await api<Availability>(`/venues/${id}/availability?date=${date}`)) } catch { /* Retain the useful booking error. */ }
    }
    finally { setBusy(false) }
  }
  const starts = [...new Set(data?.courts.flatMap((court) => court.blocks.map((block) => block.start)) || [])].sort()
  return <div className="container section booking-page"><button className="text-button back-link" onClick={() => navigate('/')}>← Tất cả cơ sở</button><div className="booking-heading"><div><span className="eyebrow">Lịch sân · Cầu lông</span><h1>{data?.venue.tenCumSan || 'Chọn lịch sân'}</h1><p>{data?.venue.diaChi}</p></div><label>Ngày chơi<input type="date" min={today()} value={date} onChange={(event) => changeDate(event.target.value)} /></label></div>
    <div className="booking-layout"><div><div className="booking-toolbar"><div><strong>Thời lượng buổi chơi</strong><p>Chọn mốc bắt đầu; mỗi bước kéo dài thêm 30 phút.</p></div><div className="duration-control"><button className={duration === 30 ? 'active' : ''} onClick={() => changeDuration(30)}>30 phút</button><button className={duration === 60 ? 'active' : ''} onClick={() => changeDuration(60)}>60 phút</button><button onClick={() => changeDuration(Math.min(duration + 30, 720))} disabled={duration >= 720}>+ 30 phút</button><span>{duration >= 90 ? `${duration} phút` : ''}</span></div></div>
      {error && <p className="notice error" role="alert">{error}</p>}{!data && !error && <div className="empty">Đang tải lịch sân…</div>}{data && !data.courts.length && <div className="empty">Cơ sở chưa có sân đang mở.</div>}{data && data.courts.length > 0 && <div className="schedule-scroll"><div className="schedule-grid" style={{ gridTemplateColumns: `90px repeat(${data.courts.length}, minmax(160px, 1fr))` }}><div className="schedule-head time-head">Giờ</div>{data.courts.map((court) => <div className="schedule-head" key={court.maSan}>{court.tenSan}</div>)}{starts.map((start) => <div className="schedule-row" key={start} style={{ display: 'contents' }}><div className="time-cell">{start}</div>{data.courts.map((court) => { const block = court.blocks.find((item) => item.start === start); const index = court.blocks.findIndex((item) => item.start === start); const free = canSelect(court, start); const current = selected?.courtId === court.maSan && selected.start === start; const total = free ? court.blocks.slice(index, index + duration / 30).reduce((sum, item) => sum + (item.price || 0), 0) : 0; return <button key={court.maSan} disabled={!free} className={`schedule-cell ${current ? 'chosen' : free ? 'available' : 'unavailable'}`} title={free ? `Chọn ${court.tenSan} lúc ${start}` : statusText[block?.status || ''] || 'Đóng cửa'} onClick={() => { setSelected({ courtId: court.maSan, start }); setQuote(null) }}><strong>{free ? money(total) : statusText[block?.status || ''] || 'Đóng cửa'}</strong><small>{free ? `${duration} phút` : ''}</small></button> })}</div>)}</div></div>}</div>
      <aside className="booking-summary surface"><span className="eyebrow">Bảng kê của bạn</span><h2>{quote ? 'Sẵn sàng giữ chỗ' : 'Chọn một khung giờ'}</h2>{quote ? <><dl><div><dt>Cơ sở</dt><dd>{quote.venue.tenCumSan}</dd></div><div><dt>Sân</dt><dd>{quote.court.tenSan}</dd></div><div><dt>Ngày</dt><dd>{quote.date}</dd></div><div><dt>Giờ chơi</dt><dd>{quote.start}–{quote.end}</dd></div><div><dt>Thời lượng</dt><dd>{quote.durationMinutes} phút</dd></div></dl><div className="booking-price"><span>Tạm tính</span><strong>{money(quote.total)}</strong></div><button className="button primary full" disabled={busy} onClick={() => void hold()}>{busy ? 'Đang giữ…' : user ? 'Giữ chỗ 10 phút' : 'Đăng nhập để giữ chỗ'}</button><p className="summary-note">Giá và chỗ trống sẽ được kiểm tra lại khi bạn bấm giữ. Thanh toán trực tuyến sẽ được nối ở giai đoạn tiếp theo.</p></> : <p>Chọn sân và giờ bắt đầu ở lịch bên cạnh để xem giá từng block 30 phút.</p>}</aside></div></div>
}
