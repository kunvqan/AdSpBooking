import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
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
  bookingStatusNames,
  bookingTime,
  money,
  durationText,
} from '../features/bookings/types'
import type { Booking } from '../features/bookings/types'

function AccountBookings() {
  const auth = useAuth(),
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
      {!data && !error && <LoadingState message="Đang tải đơn đặt…" />}
      {error && <ErrorState message={error.message} retry={retry} />}
      {data && (
        <>
          {!data.items.length ? (
            <div className="request-state">
              <h2>Chưa có đơn đặt</h2>
              <p>Chọn sân và giờ phù hợp để bắt đầu.</p>
              <Link to="/venues" className="button button-primary">
                Khám phá sân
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
                      {bookingStatusNames[order.status]}
                    </span>
                    <h2>
                      #{order.id} · {order.venue.name}
                    </h2>
                    <p>
                      {order.courtCount} sân ·{' '}
                      {durationText(order.totalMinutes)} · Từ{' '}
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
                          ? 'Thanh toán cần kiểm tra'
                          : 'Đã thanh toán'}
                      </p>
                    )}
                  </div>
                  <strong>{money(order.total)}</strong>
                  <span>Xem đơn →</span>
                </Link>
              ))}
            </div>
          )}
          {data.totalPages > 1 && (
            <div className="pagination">
              <button
                className="button button-secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Trang trước
              </button>
              <span>
                Trang {page} / {data.totalPages}
              </span>
              <button
                className="button button-secondary"
                disabled={page >= data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                Trang sau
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
    navigate = useNavigate()
  const [saved] = useState(savedBookings),
    [pending, setPending] = useState(pendingBooking),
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
        cause instanceof Error ? cause.message : 'Chưa kiểm tra được yêu cầu.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="container booking-detail-page">
      <p className="eyebrow">LỊCH CHƠI CỦA BẠN</p>
      <h1>Đơn đặt của tôi</h1>
      {auth.status === 'loading' && (
        <LoadingState message="Đang kiểm tra đăng nhập…" />
      )}
      {auth.status === 'error' && (
        <ErrorState
          message="Chưa kiểm tra được phiên truy cập."
          retry={() => {
            void auth.refresh().catch(() => {})
          }}
        />
      )}
      {pending?.actor === actor && (
        <div className="pending-booking">
          <p>
            Có một yêu cầu giữ chỗ chưa nhận được kết quả. Kiểm tra lại để tránh
            tạo lượt đặt mới.
          </p>
          <button
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              void recover()
            }}
          >
            {busy ? 'Đang kiểm tra…' : 'Kiểm tra yêu cầu giữ chỗ'}
          </button>
          <button
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              clearPendingBooking()
              setPending(null)
            }}
          >
            Bỏ bản nháp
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
          <p className="page-description">
            Bạn đang đặt sân với tư cách Guest.{' '}
            <Link to="/login?next=%2Fbookings">Đăng nhập</Link> để xem đơn gắn
            với tài khoản.
          </p>
        ))}
      {saved.length > 0 ? (
        <div className="guest-booking-list">
          <h2>Đơn Guest đã lưu trong phiên trình duyệt</h2>
          {saved.map((order) => (
            <Link
              className="booking-list-card"
              key={order.id}
              to={bookingLink(order.id, order.token)}
            >
              <div>
                <h3>
                  Đơn #{order.id} · {order.venueName}
                </h3>
                <p>
                  {bookingDate(order.startsAt)} · {bookingTime(order.startsAt)}
                </p>
              </div>
              <span>Xem đơn →</span>
            </Link>
          ))}
        </div>
      ) : (
        auth.status === 'ready' &&
        !auth.session?.user && (
          <div className="request-state">
            <h2>Chưa có đơn Guest được lưu</h2>
            <p>Nếu đã đặt ở phiên khác, hãy mở liên kết tra cứu bạn đã lưu.</p>
            <Link to="/venues" className="button button-primary">
              Khám phá sân
            </Link>
          </div>
        )
      )}
    </section>
  )
}
