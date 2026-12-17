import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import type { AuthUser } from '../auth/types'
import {
  bookingLink,
  clearPendingBooking,
  prepareBooking,
  saveBooking,
} from './storage'
import { money, repeatText } from './types'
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
    { t, lang, durationLabel } = usePreferences(),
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
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa thể giữ chỗ.', 'Could not create hold.'),
      )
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
            {quote.recurring
              ? t('ĐẶT LỊCH CỐ ĐỊNH', 'RECURRING BOOKING')
              : t('ĐẶT SÂN VÃNG LAI', 'CASUAL BOOKING')}
          </p>
          <h2 id="checkout-title">{t('Kiểm tra đơn đặt', 'Review Booking')}</h2>
        </div>
        <button
          type="button"
          className="checkout-close"
          aria-label={t('Quay lại chọn giờ', 'Back to slot selection')}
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
              {quote.courtCount} {t('sân', 'courts')} ·{' '}
              {quote.recurring
                ? `${repeatText(quote.recurring.weekdays, lang)} · ${new Set(quote.slots.map((slot) => slot.date)).size} ${t('buổi trong', 'sessions over')} ${quote.recurring.recurringDays} ${t('ngày', 'days')}`
                : `${quote.slots.length} ${t('ô', 'slots')}`}{' '}
              · {durationLabel(quote.totalMinutes)}
            </p>
            {quote.originalTotal !== undefined && (
              <p>
                {t('Giá gốc', 'Original')} {money(quote.originalTotal)} ·{' '}
                {t('Giảm 10% mỗi giờ', '10% hourly discount')}
              </p>
            )}
          </div>
          <strong>{money(quote.total)}</strong>
        </div>
        <div
          className="checkout-lines"
          aria-label={t('Các khung giờ trong đơn', 'Time slots in booking')}
        >
          <table>
            <thead>
              <tr>
                <th>{t('Sân', 'Court')}</th>
                <th>{t('Ngày', 'Date')}</th>
                <th>{t('Khung giờ', 'Time slot')}</th>
                <th>{t('Tiền', 'Amount')}</th>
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
        <h3>{t('Thông tin liên hệ', 'Contact Information')}</h3>
        {!user && (
          <p className="muted">
            {t(
              'Bạn có thể đặt sân không cần đăng nhập.',
              'You can book without signing in.',
            )}{' '}
            <Link
              to={`/login?next=${encodeURIComponent(`/venues/${quote.venueId}/booking`)}`}
            >
              {t('Đăng nhập', 'Sign in')}
            </Link>{' '}
            {t('để lưu đơn vào tài khoản.', 'to save bookings to your account.')}
          </p>
        )}
        <div className="booking-contact-grid">
          <label>
            {t('Tên của bạn', 'Your name')}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              placeholder={t('Nhập tên của bạn', 'Enter your name')}
            />
          </label>
          <label>
            {t('Số điện thoại', 'Phone number')}
            <span className="booking-contact-phone">
              <span aria-hidden="true">🇻🇳 +84</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                maxLength={20}
                autoComplete="tel"
                placeholder={t('Nhập số điện thoại', 'Enter phone number')}
              />
            </span>
          </label>
        </div>
        {error && (
          <div className="auth-error" role="alert">
            {error}{' '}
            <Link to="/bookings">
              {t('Kiểm tra đơn vừa gửi', 'Check submitted booking')}
            </Link>
          </div>
        )}
        {!available && (
          <p className="booking-warning" role="alert">
            {t(
              'Có ô vừa được người khác giữ hoặc lịch chưa tải được. Quay lại giỏ để kiểm tra.',
              'Some slots were just held by someone else or availability could not be loaded. Go back to check your selection.',
            )}
          </p>
        )}
        <p className="booking-help">
          {t(
            'Toàn bộ ô trong giỏ được giữ cùng lúc trong 10 phút. Đơn chỉ được xác nhận đặt sân sau khi thanh toán hợp lệ.',
            'All selected slots are held together for 10 minutes. Your booking is only confirmed once payment succeeds.',
          )}
        </p>
        <div className="checkout-actions">
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={close}
          >
            {t('Quay lại chọn giờ', 'Back to slots')}
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || !available || auth.status !== 'ready'}
          >
            {busy
              ? t('Đang giữ chỗ…', 'Holding slots…')
              : t('Giữ chỗ 10 phút', 'Hold for 10 minutes')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
