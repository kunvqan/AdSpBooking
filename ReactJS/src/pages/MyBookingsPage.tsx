import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { ErrorState, LoadingState } from '../components/RequestState'
import { getMyBookings } from '../features/bookings/api'
import { usePollingResource } from '../features/bookings/usePollingResource'
import {
  bookingLink,
  clearPendingBooking,
  pendingBooking,
  savedBookings,
  saveBooking,
} from '../features/bookings/storage'
import {
  bookingDate,
  bookingTime,
  money,
} from '../features/bookings/types'
import type { Booking } from '../features/bookings/types'

function AccountBookings() {
  const auth = useAuth(),
    { t, bookingStatusLabel, durationLabel } = usePreferences(),
    [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => getMyBookings(page, signal),
    [page],
  )
  const { data, error, retry } = usePollingResource(
    `my-bookings:${auth.session?.user?.id}:${page}`,
    load,
    15000,
  )
  return (
    <>
      {!data && !error && (
        <LoadingState message={t('Đang tải đơn đặt…', 'Loading bookings…')} />
      )}
      {error && <ErrorState message={error.message} retry={retry} />}
      {data && (
        <>
          {!data.items.length ? (
            <div className="request-state">
              <h2>{t('Chưa có đơn đặt', 'No bookings yet')}</h2>
              <p>
                {t(
                  'Chọn sân và giờ phù hợp để bắt đầu.',
                  'Pick a venue and time slot to get started.',
                )}
              </p>
              <Link to="/venues" className="button button-primary">
                {t('Khám phá sân', 'Explore Venues')}
              </Link>
            </div>
          ) : (
            <div className="booking-list">
              {data.items.map((order) => (
                <Link
                  key={order.id}
                  className="booking-list-card"
                  to={bookingLink(order.id)}
                >
                  <div>
                    <span
                      className={`booking-status status-${order.status.toLowerCase()}`}
                    >
                      {bookingStatusLabel(order.status)}
                    </span>
                    <h2>
                      #{order.id} · {order.venue.name}
                    </h2>
                    <p>
                      {order.courtCount} {t('sân', 'courts')} ·{' '}
                      {durationLabel(order.totalMinutes)} · {t('Từ', 'From')}{' '}
                      {bookingDate(order.startsAt)}
                    </p>
                    {order.payments.some(
                      (payment) => payment.status === 'SUCCEEDED',
                    ) && (
                      <p>
                        {order.payments.some(
                          (payment) =>
                            payment.processingStatus === 'NEEDS_REVIEW',
                        )
                          ? t('Thanh toán cần kiểm tra', 'Payment needs review')
                          : t('Đã thanh toán', 'Paid')}
                      </p>
                    )}
                  </div>
                  <strong>{money(order.total)}</strong>
                  <span>{t('Xem đơn →', 'View booking →')}</span>
                </Link>
              ))}
            </div>
          )}
          {data.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="button button-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                {t('Trang trước', 'Previous')}
              </button>
              <span>
                {t('Trang', 'Page')} {page} / {data.totalPages}
              </span>
              <button
                type="button"
                className="button button-secondary"
                disabled={page >= data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                {t('Trang sau', 'Next')}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

export function MyBookingsPage() {
  const auth = useAuth(),
    { t } = usePreferences(),
    navigate = useNavigate()
  const [pending, setPending] = useState(pendingBooking),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const actor = auth.session?.user
    ? `account:${auth.session.user.id}`
    : `guest:${auth.session?.csrfToken ?? ''}`
  async function recover() {
    if (!pending || pending.actor !== actor) return
    setBusy(true)
    setError('')
    try {
      const order = await auth.post<Booking>('/bookings', pending.payload)
      saveBooking(order)
      clearPendingBooking()
      setPending(null)
      navigate(bookingLink(order.id, order.guestAccessToken))
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa kiểm tra được yêu cầu.', 'Could not check the request.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="container booking-detail-page">
      <p className="eyebrow">{t('LỊCH CHƠI CỦA BẠN', 'YOUR SCHEDULE')}</p>
      <h1>{t('Đơn đặt của tôi', 'My Bookings')}</h1>
      {auth.status === 'loading' && (
        <LoadingState
          message={t('Đang kiểm tra đăng nhập…', 'Checking sign-in status…')}
        />
      )}
      {auth.status === 'error' && (
        <ErrorState
          message={t(
            'Chưa kiểm tra được phiên truy cập.',
            'Unable to verify your session.',
          )}
          retry={() => {
            void auth.refresh().catch(() => {})
          }}
        />
      )}
      {pending?.actor === actor && (
        <div className="pending-booking">
          <p>
            {t(
              'Có một yêu cầu giữ chỗ chưa nhận được kết quả. Kiểm tra lại để tránh tạo lượt đặt mới.',
              'There is a pending hold request without a response. Check it first to avoid creating a duplicate booking.',
            )}
          </p>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              void recover()
            }}
          >
            {busy
              ? t('Đang kiểm tra…', 'Checking…')
              : t('Kiểm tra yêu cầu giữ chỗ', 'Check hold request')}
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              clearPendingBooking()
              setPending(null)
            }}
          >
            {t('Bỏ bản nháp', 'Discard draft')}
          </button>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
      {auth.status === 'ready' &&
        (auth.session?.user ? (
          <AccountBookings key={auth.session.user.id} />
        ) : (
          <GuestBookings />
        ))}
    </section>
  )
}

function GuestBookings() {
  const { t } = usePreferences()
  const [saved] = useState(savedBookings)
  return (
    <>
      <p className="page-description">
        <Link to="/login?next=%2Fbookings">{t('Đăng nhập', 'Sign in')}</Link>{' '}
        {t(
          'để xem đơn đã đặt bằng tài khoản.',
          'to view bookings made with your account.',
        )}
      </p>
      {saved.length > 0 ? (
        <div className="guest-booking-list">
          <h2>
            {t('Đơn đặt không đăng nhập đã lưu', 'Saved guest bookings')}
          </h2>
          {saved.map((order) => (
            <Link
              className="booking-list-card"
              key={order.id}
              to={bookingLink(order.id, order.token)}
            >
              <div>
                <h3>
                  {t('Đơn', 'Booking')} #{order.id} · {order.venueName}
                </h3>
                <p>
                  {bookingDate(order.startsAt)} · {bookingTime(order.startsAt)}
                </p>
              </div>
              <span>{t('Xem đơn →', 'View booking →')}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="request-state">
          <h2>{t('Chưa có đơn nào được lưu', 'No saved bookings yet')}</h2>
          <p>
            {t(
              'Nếu đã đặt sân, hãy mở liên kết tra cứu đơn bạn đã lưu.',
              'If you already booked a court, open the booking lookup link you saved.',
            )}
          </p>
          <Link to="/venues" className="button button-primary">
            {t('Khám phá sân', 'Explore Venues')}
          </Link>
        </div>
      )}
    </>
  )
}
