import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { ErrorState, LoadingState } from '../components/RequestState'
import { getBooking } from '../features/bookings/api'
import { BookingPaymentPanel } from '../features/payments/BookingPaymentPanel'
import { usePollingResource } from '../features/bookings/usePollingResource'
import {
  bookingLink,
  bookingToken,
  saveBooking,
} from '../features/bookings/storage'
import {
  bookingDate,
  bookingStatusNames,
  bookingTime,
  money,
  durationText,
} from '../features/bookings/types'

export function BookingDetailPage({
  id,
  accessToken,
  autoCheckPayment = false,
}: {
  id: number
  accessToken?: string
  autoCheckPayment?: boolean
}) {
  const location = useLocation(),
    auth = useAuth()
  const token = accessToken ?? bookingToken(id, location.hash)
  const load = useCallback(
    async (signal: AbortSignal) => {
      const result = await getBooking(id, token, signal)
      saveBooking(result, token)
      return result
    },
    [id, token],
  )
  const { data, error, retry } = usePollingResource(
    `booking:${id}:${auth.session?.user?.id ?? 'guest'}:${token ?? ''}`,
    load,
    5000,
  )
  const [now, setNow] = useState(Date.now),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState(''),
    [confirm, setConfirm] = useState(false),
    [copied, setCopied] = useState(false)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const remaining = data
    ? Math.max(
        0,
        Math.ceil(
          (Date.parse(data.holdExpiresAt) -
            (Date.parse(data.serverNow) + Math.max(0, now - data.receivedAt))) /
            1000,
        ),
      )
    : 0
  const status =
    data?.status === 'PENDING_PAYMENT' && !remaining ? 'EXPIRED' : data?.status
  useEffect(() => {
    document.title = `Đơn đặt #${id} | AdSpBooking`
  }, [id])
  async function release() {
    setBusy(true)
    setActionError('')
    try {
      await auth.post(
        `/bookings/${id}/release`,
        token ? { accessToken: token } : {},
      )
      setConfirm(false)
      retry()
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : 'Chưa thể bỏ giữ chỗ.',
      )
      retry()
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="container booking-detail-page">
      <Link className="back-link" to="/bookings">
        ← Đơn đặt của tôi
      </Link>
      <p className="eyebrow">CHI TIẾT ĐƠN ĐẶT</p>
      <h1>Đơn đặt #{id}</h1>
      {!data && !error && <LoadingState message="Đang tải đơn đặt…" />}
      {error && (
        <>
          <ErrorState message={error.message} retry={retry} />
          {!auth.session?.user && (
            <p>
              <Link to={`/login?next=${encodeURIComponent(`/bookings/${id}`)}`}>
                Đăng nhập
              </Link>{' '}
              để xem đơn gắn với tài khoản, hoặc mở liên kết Guest đã lưu.
            </p>
          )}
        </>
      )}
      {data && status && (
        <div className="booking-receipt">
          <div className="receipt-heading">
            <div>
              <span className={`booking-status status-${status.toLowerCase()}`}>
                {bookingStatusNames[status]}
              </span>
              <h2>{data.venue.name}</h2>
              <p>{data.venue.address}</p>
            </div>
            <strong className="receipt-total">{money(data.total)}</strong>
          </div>
          <dl className="receipt-fields">
            <div>
              <dt>Số sân</dt>
              <dd>{data.courtCount} sân</dd>
            </div>
            <div>
              <dt>Tổng thời lượng</dt>
              <dd>{durationText(data.totalMinutes)}</dd>
            </div>
            <div>
              <dt>Khung giờ</dt>
              <dd>Xem chi tiết từng sân và ngày bên dưới · Giờ Việt Nam</dd>
            </div>
            <div>
              <dt>Người liên hệ</dt>
              <dd>{data.contact.name}</dd>
            </div>
            <div>
              <dt>Số điện thoại</dt>
              <dd>{data.contact.phone}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{data.contact.email}</dd>
            </div>
          </dl>
          {status === 'PENDING_PAYMENT' && (
            <div
              className="hold-countdown"
              role="timer"
              aria-label="Thời gian giữ chỗ còn lại"
            >
              <span>Thời gian giữ chỗ còn lại</span>
              <strong>
                {Math.floor(remaining / 60)}:
                {String(remaining % 60).padStart(2, '0')}
              </strong>
              <p>Đơn đang chờ thanh toán, chưa phải đơn đặt sân đã xác nhận.</p>
            </div>
          )}
          {status === 'EXPIRED' && (
            <p className="booking-warning">
              Giữ chỗ đã hết hạn.{' '}
              {data.payments.length
                ? 'Nếu đã thao tác thanh toán, hãy kiểm tra kết quả hoặc liên hệ chủ sân trước khi thanh toán một đơn khác.'
                : 'Bạn có thể kiểm tra lịch và tạo lượt đặt mới.'}
            </p>
          )}
          {status === 'RELEASED' && (
            <p className="booking-help">
              Bạn đã bỏ giữ chỗ. Khung giờ có thể được người khác đặt.
            </p>
          )}
          <BookingPaymentPanel
            order={data}
            token={token}
            retry={retry}
            remaining={remaining}
            autoCheck={autoCheckPayment}
          />
          <details className="booking-price-breakdown" open>
            <summary>Chi tiết tiền đã chốt</summary>
            {data.blocks.map((b) => (
              <p key={`${b.courtId}:${b.startsAt}`}>
                <span>
                  {b.courtName} · {bookingDate(b.startsAt)} ·{' '}
                  {bookingTime(b.startsAt)}–{bookingTime(b.endsAt)} ·{' '}
                  {money(b.hourlyRate)}/giờ
                </span>
                <strong>{money(b.amount)}</strong>
              </p>
            ))}
          </details>
          {data.isGuest && token && (
            <div className="guest-receipt-link">
              <h3>Lưu liên kết tra cứu đơn</h3>
              <p>
                Liên kết này cho phép truy cập đơn Guest và thực hiện các thao
                tác của đơn. Hãy lưu riêng để mở lại khi cần.
              </p>
              <input
                aria-label="Liên kết tra cứu đơn Guest"
                readOnly
                value={`${window.location.origin}${bookingLink(id, token)}`}
                onFocus={(event) => event.target.select()}
              />
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(
                      `${window.location.origin}${bookingLink(id, token)}`,
                    )
                    .then(() => setCopied(true))
                    .catch(() =>
                      setActionError(
                        'Bạn có thể chọn và sao chép liên kết trong ô phía trên.',
                      ),
                    )
                }}
              >
                {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
              </button>
            </div>
          )}
          {actionError && (
            <p className="auth-error" role="alert">
              {actionError}
            </p>
          )}
          <div className="booking-actions">
            <Link
              className="button button-secondary"
              to={`/venues/${data.venue.id}/booking`}
            >
              Xem lịch sân
            </Link>
            {status === 'PENDING_PAYMENT' && !confirm && (
              <button
                className="button button-secondary"
                onClick={() => setConfirm(true)}
                disabled={Boolean(error) || !data.canRelease}
              >
                Bỏ giữ chỗ
              </button>
            )}
          </div>
          {confirm && status === 'PENDING_PAYMENT' && data.canRelease && (
            <div className="release-confirm">
              <p>Bạn muốn bỏ giữ chỗ của đơn này?</p>
              <button
                className="button button-secondary"
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                Tiếp tục giữ chỗ
              </button>
              <button
                className="button button-primary"
                disabled={busy || Boolean(error)}
                onClick={() => {
                  void release()
                }}
              >
                {busy ? 'Đang xử lý…' : 'Xác nhận bỏ giữ chỗ'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
