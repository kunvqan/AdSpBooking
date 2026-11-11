import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ErrorState, LoadingState } from '../components/RequestState'
import { useAuth } from '../features/auth/auth.context'
import { CancellationSummary } from '../features/bookings/CancellationSummary'
import { CancellationChat } from '../features/bookings/CancellationChat'
import { RescheduleHistory } from '../features/bookings/RescheduleHistory'
import {
  getManagedBooking,
  managementBookingsPath,
  paymentName,
} from '../features/bookings/management'
import {
  bookingDate,
  bookingStatusNames,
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
    document.title = `Đơn đặt #${bookingId} | AdSpBooking`
  }, [bookingId])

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
        cause instanceof Error ? cause.message : 'Chưa xử lý được yêu cầu hủy.',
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
        ← Quay lại danh sách đơn đặt
      </Link>
      <p className="eyebrow">KHU VỰC QUẢN LÝ</p>
      <h1>Đơn đặt #{bookingId}</h1>
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải chi tiết đơn đặt…" />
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
            {order.venue.name} · Tạo lúc {bookingTime(order.createdAt)} ngày{' '}
            {bookingDate(order.createdAt)} · Giờ Việt Nam
          </p>
          <div className="managed-booking-overview">
            <section className="management-card managed-booking-card">
              <h2>Thông tin liên hệ</h2>
              <dl>
                <div>
                  <dt>Họ tên</dt>
                  <dd>
                    {order.contactName} ·{' '}
                    {order.isGuest ? 'Không đăng nhập' : 'Có tài khoản'}
                  </dd>
                </div>
                <div>
                  <dt>Số điện thoại</dt>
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
              <h2>Thông tin đơn đặt</h2>
              <dl>
                <div>
                  <dt>Trạng thái đơn</dt>
                  <dd>
                    <span
                      className={`booking-status status-${order.status.toLowerCase()}`}
                    >
                      {bookingStatusNames[order.status]}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Thanh toán</dt>
                  <dd>{paymentName(order.paymentStatus)}</dd>
                </div>
                <div>
                  <dt>Tổng tiền</dt>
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
              {order.canOpenCancellationChat && userId !== undefined && (
                <CancellationChat key={`${order.id}:${userId}`} bookingId={order.id} userId={userId} />
              )}
              {order.cancellation.status === 'PENDING' && (
                <>
                  <p>
                    {order.canApproveCancellation
                      ? 'Duyệt sẽ hủy toàn bộ đơn và giải phóng lịch. Khoản đã thanh toán không được hoàn.'
                      : 'Đơn đã đến giờ chơi hoặc không còn đủ điều kiện duyệt hủy.'}
                  </p>
                  <div className="form-field">
                    <label htmlFor="cancellation-response">
                      Phản hồi cho khách (không bắt buộc)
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
                      Từ chối yêu cầu
                    </button>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={deciding || !order.canApproveCancellation}
                      onClick={() => {
                        void decideCancellation('APPROVED')
                      }}
                    >
                      Duyệt hủy toàn bộ đơn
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
            <h2 id="managed-slots-title">Khung giờ đã chọn</h2>
            <div className="table-scroll">
              <table
                className="managed-booking-table"
                aria-labelledby="managed-slots-title"
              >
                <thead>
                  <tr>
                    <th scope="col">Ngày chơi</th>
                    <th scope="col">Sân</th>
                    <th scope="col">Khung giờ</th>
                    <th scope="col">Giá mỗi giờ</th>
                    <th scope="col">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {order.slots.map((slot) => (
                    <tr key={slot.id}>
                      <td>{bookingDate(slot.startsAt)}</td>
                      <td>
                        {slot.courtName}
                        {slot.status === 'CANCELLED' && (
                          <small>Khung giờ đã hủy</small>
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
            <h2 id="managed-payments-title">Lịch sử giao dịch</h2>
            {order.payments.length ? (
              <div className="table-scroll">
                <table
                  className="managed-booking-table"
                  aria-labelledby="managed-payments-title"
                >
                  <thead>
                    <tr>
                      <th scope="col">Mã tham chiếu</th>
                      <th scope="col">Thời gian tạo</th>
                      <th scope="col">Số tiền</th>
                      <th scope="col">Kết quả giao dịch</th>
                      <th scope="col">Thời gian thanh toán</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.payments.map((payment) => (
                      <tr key={payment.reference}>
                        <td>
                          VNPay · {payment.reference}
                          {payment.transactionId && (
                            <small>Mã giao dịch: {payment.transactionId}</small>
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
                          {paymentName(payment.status)}
                          {payment.needsReview && (
                            <small className="managed-payment-review">
                              Thanh toán cần kiểm tra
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
              <p className="muted">Đơn này chưa có giao dịch thanh toán.</p>
            )}
          </section>
        </>
      )}
    </section>
  )
}
