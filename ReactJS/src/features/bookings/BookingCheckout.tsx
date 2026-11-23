import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth.context'
import type { AuthUser } from '../auth/types'
import {
  bookingLink,
  clearPendingBooking,
  prepareBooking,
  saveBooking,
} from './storage'
import { durationText, money, repeatText } from './types'
import type { Booking, BookingQuote } from './types'

export function BookingCheckout({
  quote,
  user,
  close,
  retry,
  available,
}: {
  quote: BookingQuote
  user: AuthUser | null
  close: () => void
  retry: () => void
  available: boolean
}) {
  const auth = useAuth(),
    navigate = useNavigate(),
    dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(user?.name ?? ''),
    [phone, setPhone] = useState(user?.phone ?? '')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const actor = user
        ? `account:${user.id}`
        : `guest:${auth.session?.csrfToken ?? ''}`
      const payload = prepareBooking(actor, {
        ...(quote.recurring ?? { slots: quote.slots }),
        contactName: name.trim(),
        contactPhone: phone.trim(),
        quoteHash: quote.quoteHash,
      })
      const result = await auth.post<Booking>('/bookings', payload)
      saveBooking(result)
      clearPendingBooking()
      navigate(bookingLink(result.id, result.guestAccessToken))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa thể giữ chỗ.')
      retry()
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="booking-checkout-dialog"
      aria-labelledby="checkout-title"
      onCancel={(event) => {
        if (busy) event.preventDefault()
        else close()
      }}
    >
      <div className="checkout-title">
        <div>
          <p className="eyebrow">
            {quote.recurring ? 'ĐẶT LỊCH CỐ ĐỊNH' : 'ĐẶT SÂN VÃNG LAI'}
          </p>
          <h2 id="checkout-title">Kiểm tra đơn đặt</h2>
        </div>
        <button
          className="checkout-close"
          aria-label="Quay lại chọn giờ"
          disabled={busy}
          onClick={close}
        >
          ×
        </button>
      </div>
      <form className="booking-contact" onSubmit={submit}>
        <div className="booking-summary">
          <div>
            <h3>{quote.venueName}</h3>
            <p>
              {quote.courtCount} sân ·{' '}
              {quote.recurring
                ? `${repeatText(quote.recurring.weekdays)} · ${new Set(quote.slots.map((slot) => slot.date)).size} buổi trong ${quote.recurring.recurringDays} ngày`
                : `${quote.slots.length} ô`}{' '}
              · {durationText(quote.totalMinutes)}
            </p>
            {quote.originalTotal !== undefined && (
              <p>Giá gốc {money(quote.originalTotal)} · Giảm 10% mỗi giờ</p>
            )}
          </div>
          <strong>{money(quote.total)}</strong>
        </div>
        <div className="checkout-lines" aria-label="Các khung giờ trong đơn">
          <table>
            <thead>
              <tr>
                <th>Sân</th>
                <th>Ngày</th>
                <th>Khung giờ</th>
                <th>Tiền</th>
              </tr>
            </thead>
            <tbody>
              {quote.blocks.map((b) => (
                <tr key={`${b.courtId}:${b.date}:${b.from}`}>
                  <td>{b.courtName}</td>
                  <td>{b.date.split('-').reverse().join('/')}</td>
                  <td>
                    {b.from}–{b.to}
                  </td>
                  <td>{money(b.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Thông tin liên hệ</h3>
        {!user && (
          <p className="muted">
            Bạn có thể đặt sân không cần đăng nhập.{' '}
            <Link
              to={`/login?next=${encodeURIComponent(`/venues/${quote.venueId}/booking`)}`}
            >
              Đăng nhập
            </Link>{' '}
            để lưu đơn vào tài khoản.
          </p>
        )}
        <div className="booking-contact-grid">
          <label>
            Tên của bạn
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              placeholder="Nhập tên của bạn"
            />
          </label>
          <label>
            Số điện thoại
            <span className="booking-contact-phone">
              <span aria-hidden="true">🇻🇳 +84</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                maxLength={20}
                autoComplete="tel"
                placeholder="Nhập số điện thoại"
              />
            </span>
          </label>
        </div>
        {error && (
          <div className="auth-error" role="alert">
            {error} <Link to="/bookings">Kiểm tra đơn vừa gửi</Link>
          </div>
        )}
        {!available && (
          <p className="booking-warning" role="alert">
            Có ô vừa được người khác giữ hoặc lịch chưa tải được. Quay lại giỏ
            để kiểm tra.
          </p>
        )}
        <p className="booking-help">
          Toàn bộ ô trong giỏ được giữ cùng lúc trong 10 phút. Đơn chỉ được xác
          nhận đặt sân sau khi thanh toán hợp lệ.
        </p>
        <div className="checkout-actions">
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={close}
          >
            Quay lại chọn giờ
          </button>
          <button
            className="button button-primary"
            disabled={busy || !available || auth.status !== 'ready'}
          >
            {busy ? 'Đang giữ chỗ…' : 'Giữ chỗ 10 phút'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
