import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { submitOnEnter, usePreferences } from '../lib/preferences.context'
import { ErrorState, LoadingState } from '../components/RequestState'
import { getBooking } from '../features/bookings/api'
import { BookingReschedule } from '../features/bookings/BookingReschedule'
import { RescheduleHistory } from '../features/bookings/RescheduleHistory'
import { CancellationSummary } from '../features/bookings/CancellationSummary'
import { BookingPaymentPanel } from '../features/payments/BookingPaymentPanel'
import { usePollingResource } from '../features/bookings/usePollingResource'
import {
  bookingLink,
  bookingToken,
  saveBooking,
} from '../features/bookings/storage'
import {
  bookingDate,
  bookingTime,
  money,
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
    auth = useAuth(),
    { t, bookingStatusLabel, durationLabel } = usePreferences()
  const token = accessToken ?? bookingToken(id, location.hash)
  const user = auth.session?.user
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
    [showReschedule, setShowReschedule] = useState(false),
    [rescheduleDone, setRescheduleDone] = useState(false),
    [showCancellation, setShowCancellation] = useState(false),
    [cancellationSent, setCancellationSent] = useState(false),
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
    document.title = `${t('Đơn đặt', 'Booking')} #${id} | AdSpBooking`
  }, [id, t])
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
        cause instanceof Error
          ? cause.message
          : t('Chưa thể bỏ giữ chỗ.', 'Unable to release hold.'),
      )
      retry()
    } finally {
      setBusy(false)
    }
  }

  async function requestCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = String(
      new FormData(event.currentTarget).get('reason') ?? '',
    ).trim()
    if (!reason) {
      setActionError(
        t('Vui lòng nhập lý do hủy.', 'Please enter a cancellation reason.'),
      )
      return
    }
    setBusy(true)
    setActionError('')
    try {
      await auth.post(`/bookings/${id}/cancellation`, { reason })
      setCancellationSent(true)
      setShowCancellation(false)
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : t(
              'Chưa gửi được yêu cầu hủy.',
              'Unable to submit cancellation request.',
            ),
      )
    } finally {
      retry()
      setBusy(false)
    }
  }
  return (
    <section className="container booking-detail-page">
      <Link className="back-link" to="/bookings">
        ← {t('Đơn đặt của tôi', 'My Bookings')}
      </Link>
      <p className="eyebrow">{t('CHI TIẾT ĐƠN ĐẶT', 'BOOKING DETAILS')}</p>
      <h1>
        {t('Đơn đặt', 'Booking')} #{id}
      </h1>
      {!data && !error && (
        <LoadingState message={t('Đang tải đơn đặt…', 'Loading booking…')} />
      )}
      {error && (
        <>
          <ErrorState message={error.message} retry={retry} />
          {!auth.session?.user && (
            <p>
              <Link to={`/login?next=${encodeURIComponent(`/bookings/${id}`)}`}>
                {t('Đăng nhập', 'Sign in')}
              </Link>{' '}
              {t(
                'để xem đơn đặt bằng tài khoản, hoặc mở liên kết tra cứu đã lưu.',
                'to view account bookings, or open your saved guest lookup link.',
              )}
            </p>
          )}
        </>
      )}
      {data && status && (
        <div className="booking-receipt">
          <div className="receipt-heading">
            <div>
              <span className={`booking-status status-${status.toLowerCase()}`}>
                {bookingStatusLabel(status)}
              </span>
              <h2>{data.venue.name}</h2>
              <p>{data.venue.address}</p>
            </div>
            <strong className="receipt-total">{money(data.total)}</strong>
          </div>
          <dl className="receipt-fields">
            <div>
              <dt>{t('Số sân', 'Courts')}</dt>
              <dd>
                {data.courtCount} {t('sân', 'courts')}
              </dd>
            </div>
            <div>
              <dt>{t('Tổng thời lượng', 'Total duration')}</dt>
              <dd>{durationLabel(data.totalMinutes)}</dd>
            </div>
            <div>
              <dt>{t('Khung giờ', 'Time slots')}</dt>
              <dd>
                {t(
                  'Xem chi tiết từng sân và ngày bên dưới · Giờ Việt Nam',
                  'See court and date breakdown below · Vietnam Time',
                )}
              </dd>
            </div>
            <div>
              <dt>{t('Người liên hệ', 'Contact name')}</dt>
              <dd>{data.contact.name}</dd>
            </div>
            <div>
              <dt>{t('Số điện thoại', 'Phone number')}</dt>
              <dd>{data.contact.phone}</dd>
            </div>
            {data.contact.email && (
              <div>
                <dt>Email</dt>
                <dd>{data.contact.email}</dd>
              </div>
            )}
          </dl>
          {status === 'PENDING_PAYMENT' && (
            <div
              className="hold-countdown"
              role="timer"
              aria-label={t('Thời gian giữ chỗ còn lại', 'Remaining hold time')}
            >
              <span>{t('Thời gian giữ chỗ còn lại', 'Remaining hold time')}</span>
              <strong>
                {Math.floor(remaining / 60)}:
                {String(remaining % 60).padStart(2, '0')}
              </strong>
              <p>
                {t(
                  'Đơn đang chờ thanh toán, chưa phải đơn đặt sân đã xác nhận.',
                  'This booking is pending payment and is not yet confirmed.',
                )}
              </p>
            </div>
          )}
          {status === 'EXPIRED' && (
            <p className="booking-warning">
              {t('Giữ chỗ đã hết hạn.', 'Hold has expired.')}{' '}
              {data.payments.length
                ? t(
                    'Nếu đã thao tác thanh toán, hãy kiểm tra kết quả hoặc liên hệ chủ sân trước khi thanh toán một đơn khác.',
                    'If you already paid, check the payment status or contact the venue owner before paying for another booking.',
                  )
                : t(
                    'Bạn có thể kiểm tra lịch và tạo lượt đặt mới.',
                    'You can check availability and create a new booking.',
                  )}
            </p>
          )}
          {status === 'RELEASED' && (
            <p className="booking-help">
              {t(
                'Bạn đã bỏ giữ chỗ. Khung giờ có thể được người khác đặt.',
                'You released this hold. The time slots are now available for others.',
              )}
            </p>
          )}
          <BookingPaymentPanel
            order={data}
            token={token}
            retry={retry}
            remaining={remaining}
            autoCheck={autoCheckPayment}
          />
          <RescheduleHistory records={data.rescheduleHistory ?? []} />
          {user && !data.isGuest && data.cancellation && (
            <section className="management-card booking-cancellation">
              <CancellationSummary request={data.cancellation} />
              {data.cancellation.status === 'PENDING' && (
                <p>
                  {t(
                    'Lịch của bạn vẫn được giữ trong lúc chờ duyệt.',
                    'Your booking remains active while waiting for approval.',
                  )}
                </p>
              )}
              {data.cancellation.status === 'APPROVED' && (
                <p>
                  {t(
                    'Toàn bộ lịch trong đơn đã được hủy. Khoản đã thanh toán không được hoàn.',
                    'All slots in this booking have been cancelled. Paid amounts are non-refundable.',
                  )}
                </p>
              )}
            </section>
          )}
          <details className="booking-price-breakdown" open>
            <summary>{t('Chi tiết tiền đã chốt', 'Confirmed Price Breakdown')}</summary>
            {data.blocks.map((b) => (
              <p key={`${b.courtId}:${b.startsAt}`}>
                <span>
                  {b.courtName} · {bookingDate(b.startsAt)} ·{' '}
                  {bookingTime(b.startsAt)}–{bookingTime(b.endsAt)} ·{' '}
                  {money(b.hourlyRate)}/{t('giờ', 'hr')}
                </span>
                <strong>{money(b.amount)}</strong>
              </p>
            ))}
          </details>
          {data.isGuest && token && (
            <div className="guest-receipt-link">
              <h3>{t('Lưu liên kết tra cứu đơn', 'Save Booking Lookup Link')}</h3>
              <p>
                {t(
                  'Hãy lưu liên kết này để mở lại đơn khi cần. Chỉ chia sẻ với người bạn muốn cho phép truy cập đơn.',
                  'Save this link to revisit your booking later. Only share it with people you trust.',
                )}
              </p>
              <input
                aria-label={t('Liên kết tra cứu đơn', 'Booking lookup link')}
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
                        t(
                          'Bạn có thể chọn và sao chép liên kết trong ô phía trên.',
                          'You can select and copy the link from the box above.',
                        ),
                      ),
                    )
                }}
              >
                {copied
                  ? t('Đã sao chép', 'Copied')
                  : t('Sao chép liên kết', 'Copy link')}
              </button>
            </div>
          )}
          {actionError && (
            <p className="auth-error" role="alert">
              {actionError}
            </p>
          )}
          {rescheduleDone && (
            <p className="booking-help" role="status">
              {t('Đã cập nhật lịch đặt sân.', 'Booking schedule updated.')}
            </p>
          )}
          <div className="booking-actions">
            <Link
              className="button button-secondary"
              to={`/venues/${data.venue.id}/booking`}
            >
              {t('Xem lịch sân', 'View venue schedule')}
            </Link>
            {status === 'PENDING_PAYMENT' && !confirm && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setConfirm(true)}
                disabled={Boolean(error) || !data.canRelease}
              >
                {t('Bỏ giữ chỗ', 'Release hold')}
              </button>
            )}
            {user &&
              !data.isGuest &&
              data.canReschedule &&
              !showReschedule &&
              !showCancellation &&
              !cancellationSent && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={Boolean(error)}
                  onClick={() => {
                    setRescheduleDone(false)
                    setShowReschedule(true)
                  }}
                >
                  {t('Đổi lịch / Đổi sân', 'Reschedule / Change Court')}
                </button>
              )}
            {auth.session?.user &&
              !data.isGuest &&
              data.canRequestCancellation &&
              !showReschedule &&
              !showCancellation &&
              !cancellationSent && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={Boolean(error)}
                  onClick={() => setShowCancellation(true)}
                >
                  {t('Yêu cầu hủy đơn', 'Request Cancellation')}
                </button>
              )}
          </div>
          {user && !data.isGuest && data.canReschedule && showReschedule && (
            <BookingReschedule
              booking={data}
              close={() => setShowReschedule(false)}
              onChanged={() => {
                setShowReschedule(false)
                setRescheduleDone(true)
                retry()
              }}
            />
          )}
          {auth.session?.user &&
            !data.isGuest &&
            data.canRequestCancellation &&
            showCancellation && (
              <form
                className="management-card booking-cancellation"
                onSubmit={(event) => {
                  void requestCancellation(event)
                }}
              >
                <h2>
                  {t('Yêu cầu hủy toàn bộ đơn', 'Request Full Cancellation')}
                </h2>
                <p>
                  {t(
                    'Nếu được duyệt, toàn bộ khung giờ sẽ được giải phóng. Khoản đã thanh toán không được hoàn.',
                    'If approved, all slots will be released. Paid amounts are non-refundable.',
                  )}
                </p>
                <div className="form-field">
                  <label htmlFor="cancellation-reason">
                    {t('Lý do hủy', 'Cancellation reason')}
                  </label>
                  <textarea
                    id="cancellation-reason"
                    name="reason"
                    rows={3}
                    maxLength={1000}
                    placeholder={t(
                      'Nhập lý do hủy… (Enter để gửi, Shift+Enter xuống dòng)',
                      'Enter cancellation reason… (Enter to submit, Shift+Enter for new line)',
                    )}
                    onKeyDown={(event) => submitOnEnter(event, !busy)}
                    required
                    disabled={busy}
                  />
                </div>
                <div className="booking-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => {
                      setShowCancellation(false)
                      setActionError('')
                    }}
                  >
                    {t('Quay lại', 'Back')}
                  </button>
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={busy || Boolean(error)}
                  >
                    {busy
                      ? t('Đang gửi…', 'Submitting…')
                      : t('Gửi yêu cầu', 'Submit request')}
                  </button>
                </div>
              </form>
            )}
          {confirm && status === 'PENDING_PAYMENT' && data.canRelease && (
            <div className="release-confirm">
              <p>
                {t(
                  'Bạn muốn bỏ giữ chỗ của đơn này?',
                  'Release the hold for this booking?',
                )}
              </p>
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                {t('Tiếp tục giữ chỗ', 'Keep hold')}
              </button>
              <button
                type="button"
                className="button button-primary"
                disabled={busy || Boolean(error)}
                onClick={() => {
                  void release()
                }}
              >
                {busy
                  ? t('Đang xử lý…', 'Processing…')
                  : t('Xác nhận bỏ giữ chỗ', 'Confirm release')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
