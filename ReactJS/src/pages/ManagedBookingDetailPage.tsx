import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ErrorState, LoadingState } from '../components/RequestState'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { CancellationSummary } from '../features/bookings/CancellationSummary'
import { RescheduleHistory } from '../features/bookings/RescheduleHistory'
import {
  getManagedBooking,
  managementBookingsPath,
  paymentName,
} from '../features/bookings/management'
import {
  bookingDate,
  bookingTime,
  money,
} from '../features/bookings/types'
import { useApiResource } from '../lib/useApiResource'
import { ApiError } from '../lib/api'

export function ManagedBookingDetailPage({
  venueId,
  bookingId,
}: {
  venueId: string
  bookingId: string
}) {
  const auth = useAuth()
  const { t, lang, bookingStatusLabel } = usePreferences()
  const userId = auth.session?.user?.id
  const { search } = useLocation()
  const load = useCallback(
    (signal: AbortSignal) => getManagedBooking(venueId, bookingId, signal),
    [venueId, bookingId],
  )
  const { resource, retry } = useApiResource(
    `managed-booking:${userId}:${venueId}:${bookingId}`,
    load,
  )
  const order = resource.status === 'success' ? resource.data : null
  const [response, setResponse] = useState('')
  const [deciding, setDeciding] = useState(false)
  const [decisionError, setDecisionError] = useState('')

  useEffect(() => {
    document.title = `${t('Đơn đặt', 'Booking')} #${bookingId} | AdSpBooking`
  }, [bookingId, t])

  async function decideCancellation(decision: 'APPROVED' | 'REJECTED') {
    setDeciding(true)
    setDecisionError('')
    try {
      await auth.post(
        `${managementBookingsPath(venueId)}/${bookingId}/cancellation/decision`,
        {
          decision,
          response: response.trim(),
        },
      )
      setResponse('')
      retry()
    } catch (cause) {
      setDecisionError(
        cause instanceof Error
          ? cause.message
          : t(
              'Chưa xử lý được yêu cầu hủy.',
              'Unable to process cancellation request.',
            ),
      )
      if (cause instanceof ApiError && [403, 404, 409].includes(cause.status))
        retry()
    } finally {
      setDeciding(false)
    }
  }

  return (
    <section className="container account-page managed-bookings">
      <Link className="back-link" to={managementBookingsPath(venueId) + search}>
        ← {t('Quay lại danh sách đơn đặt', 'Back to bookings list')}
      </Link>
      <p className="eyebrow">{t('KHU VỰC QUẢN LÝ', 'MANAGEMENT AREA')}</p>
      <h1>
        {t('Đơn đặt', 'Booking')} #{bookingId}
      </h1>
      {resource.status === 'loading' && (
        <LoadingState
          message={t('Đang tải chi tiết đơn đặt…', 'Loading booking details…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {decisionError && (
        <p className="auth-error" role="alert">
          {decisionError}
        </p>
      )}
      {order && (
        <>
          <p className="page-description">
            {order.venue.name} · {t('Tạo lúc', 'Created at')}{' '}
            {bookingTime(order.createdAt)} {t('ngày', 'on')}{' '}
            {bookingDate(order.createdAt)} · {t('Giờ Việt Nam', 'Vietnam Time')}
          </p>
          <div className="managed-booking-overview">
            <section className="management-card managed-booking-card">
              <h2>{t('Thông tin liên hệ', 'Contact Information')}</h2>
              <dl>
                <div>
                  <dt>{t('Họ tên', 'Full name')}</dt>
                  <dd>
                    {order.contactName} ·{' '}
                    {order.isGuest
                      ? t('Không đăng nhập', 'Guest')
                      : t('Có tài khoản', 'Account')}
                  </dd>
                </div>
                <div>
                  <dt>{t('Số điện thoại', 'Phone number')}</dt>
                  <dd>{order.contact.phone}</dd>
                </div>
                {order.contact.email && (
                  <div>
                    <dt>Email</dt>
                    <dd>{order.contact.email}</dd>
                  </div>
                )}
              </dl>
            </section>
            <section className="management-card managed-booking-card">
              <h2>{t('Thông tin đơn đặt', 'Booking Summary')}</h2>
              <dl>
                <div>
                  <dt>{t('Trạng thái đơn', 'Booking status')}</dt>
                  <dd>
                    <span
                      className={`booking-status status-${order.status.toLowerCase()}`}
                    >
                      {bookingStatusLabel(order.status)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>{t('Thanh toán', 'Payment')}</dt>
                  <dd>{paymentName(order.paymentStatus, lang)}</dd>
                </div>
                <div>
                  <dt>{t('Tổng tiền', 'Total')}</dt>
                  <dd>
                    <strong>{money(order.total)}</strong>
                  </dd>
                </div>
              </dl>
            </section>
          </div>
          {order.cancellation && (
            <section className="management-card booking-cancellation">
              <CancellationSummary request={order.cancellation} />
              {order.cancellation.status === 'PENDING' && (
                <>
                  <p>
                    {order.canApproveCancellation
                      ? t(
                          'Duyệt sẽ hủy toàn bộ đơn và giải phóng lịch. Khoản đã thanh toán không được hoàn.',
                          'Approving cancels the entire booking and releases all slots. Paid amounts are non-refundable.',
                        )
                      : t(
                          'Đơn đã đến giờ chơi hoặc không còn đủ điều kiện duyệt hủy.',
                          'This booking has already started or is no longer eligible for cancellation.',
                        )}
                  </p>
                  <div className="form-field">
                    <label htmlFor="cancellation-response">
                      {t(
                        'Phản hồi cho khách (không bắt buộc)',
                        'Response to customer (optional)',
                      )}
                    </label>
                    <textarea
                      id="cancellation-response"
                      rows={3}
                      maxLength={1000}
                      value={response}
                      onChange={(event) => setResponse(event.target.value)}
                      disabled={deciding}
                    />
                  </div>
                  <div className="booking-actions">
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={deciding}
                      onClick={() => {
                        void decideCancellation('REJECTED')
                      }}
                    >
                      {t('Từ chối yêu cầu', 'Reject request')}
                    </button>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={deciding || !order.canApproveCancellation}
                      onClick={() => {
                        void decideCancellation('APPROVED')
                      }}
                    >
                      {t('Duyệt hủy toàn bộ đơn', 'Approve cancellation')}
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
          <RescheduleHistory records={order.rescheduleHistory ?? []} />
          <section
            className="managed-booking-section"
            aria-labelledby="managed-slots-title"
          >
            <h2 id="managed-slots-title">
              {t('Khung giờ đã chọn', 'Booked Time Slots')}
            </h2>
            <div className="table-scroll">
              <table
                className="managed-booking-table"
                aria-labelledby="managed-slots-title"
              >
                <thead>
                  <tr>
                    <th scope="col">{t('Ngày chơi', 'Play date')}</th>
                    <th scope="col">{t('Sân', 'Court')}</th>
                    <th scope="col">{t('Khung giờ', 'Time slot')}</th>
                    <th scope="col">{t('Giá mỗi giờ', 'Hourly rate')}</th>
                    <th scope="col">{t('Thành tiền', 'Amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.slots.map((slot) => (
                    <tr key={slot.id}>
                      <td>{bookingDate(slot.startsAt)}</td>
                      <td>
                        {slot.courtName}
                        {slot.status === 'CANCELLED' && (
                          <small>
                            {t('Khung giờ đã hủy', 'Cancelled slot')}
                          </small>
                        )}
                      </td>
                      <td>
                        {bookingTime(slot.startsAt)} –{' '}
                        {bookingTime(slot.endsAt)}
                      </td>
                      <td className="managed-booking-money">
                        {money(slot.hourlyRate)}
                      </td>
                      <td className="managed-booking-money">
                        {money(slot.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section
            className="managed-booking-section"
            aria-labelledby="managed-payments-title"
          >
            <h2 id="managed-payments-title">
              {t('Lịch sử giao dịch', 'Payment History')}
            </h2>
            {order.payments.length ? (
              <div className="table-scroll">
                <table
                  className="managed-booking-table"
                  aria-labelledby="managed-payments-title"
                >
                  <thead>
                    <tr>
                      <th scope="col">{t('Mã tham chiếu', 'Reference')}</th>
                      <th scope="col">{t('Thời gian tạo', 'Created at')}</th>
                      <th scope="col">{t('Số tiền', 'Amount')}</th>
                      <th scope="col">{t('Kết quả giao dịch', 'Status')}</th>
                      <th scope="col">{t('Thời gian thanh toán', 'Paid at')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.payments.map((payment) => (
                      <tr key={payment.reference}>
                        <td>
                          VNPay · {payment.reference}
                          {payment.transactionId && (
                            <small>
                              {t('Mã giao dịch:', 'Transaction ID:')}{' '}
                              {payment.transactionId}
                            </small>
                          )}
                        </td>
                        <td>
                          {bookingDate(payment.createdAt)} ·{' '}
                          {bookingTime(payment.createdAt)}
                        </td>
                        <td className="managed-booking-money">
                          {money(payment.amount)}
                        </td>
                        <td>
                          {paymentName(payment.status, lang)}
                          {payment.needsReview && (
                            <small className="managed-payment-review">
                              {t(
                                'Thanh toán cần kiểm tra',
                                'Payment needs review',
                              )}
                            </small>
                          )}
                        </td>
                        <td>
                          {payment.paidAt
                            ? `${bookingDate(payment.paidAt)} · ${bookingTime(payment.paidAt)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">
                {t(
                  'Đơn này chưa có giao dịch thanh toán.',
                  'No payment transactions for this booking yet.',
                )}
              </p>
            )}
          </section>
        </>
      )}
    </section>
  )
}
