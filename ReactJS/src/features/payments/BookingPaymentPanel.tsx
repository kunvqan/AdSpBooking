import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/auth.context'
import type { Booking } from '../bookings/types'
import { bookingDate, bookingTime, money } from '../bookings/types'
import { ApiError } from '../../lib/api'
import {
  clearPaymentRequest,
  paymentRequestKey,
  savePaymentReturn,
} from './storage'

const names = {
  PENDING: 'Chờ thanh toán / xác nhận kết quả',
  SUCCEEDED: 'Thanh toán thành công',
  FAILED: 'Thanh toán thất bại',
  CANCELLED: 'Đã hủy giao dịch',
  EXPIRED: 'Hết hạn thanh toán',
}
const reasons: Record<string, string> = {
  '09': 'Thẻ hoặc tài khoản chưa đăng ký Internet Banking.',
  '10': 'Thông tin xác thực đã nhập sai quá số lần cho phép.',
  '11': 'Đã hết thời gian thanh toán.',
  '12': 'Thẻ hoặc tài khoản bị khóa.',
  '13': 'OTP thanh toán chưa đúng.',
  '24': 'Bạn đã hủy giao dịch tại cổng thanh toán.',
  '51': 'Tài khoản không đủ số dư.',
  '65': 'Tài khoản đã vượt hạn mức giao dịch trong ngày.',
  '75': 'Ngân hàng đang bảo trì.',
  '79': 'Mật khẩu thanh toán đã nhập sai quá số lần cho phép.',
}

export function BookingPaymentPanel({
  order,
  token,
  retry,
  remaining,
  autoCheck = false,
}: {
  order: Booking
  token?: string
  retry: () => void
  remaining: number
  autoCheck?: boolean
}) {
  const { post } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const checked = useRef(false)
  const latest = order.payments[0]
  const review = order.payments.find(
    (p) => p.processingStatus === 'NEEDS_REVIEW',
  )
  const paid = order.payments.find(
    (p) => p.status === 'SUCCEEDED' && p.processingStatus === 'APPLIED',
  )
  const pending = order.payments.some((p) => p.status === 'PENDING')
  const checkable = order.payments.some((p) =>
    ['PENDING', 'EXPIRED'].includes(p.status),
  )

  useEffect(() => {
    if (!autoCheck || checked.current || !order.paymentEnabled || !checkable)
      return
    checked.current = true
    void post(
      `/bookings/${order.id}/payments/refresh`,
      token ? { accessToken: token } : {},
    )
      .then(() => retry())
      .catch(() => {
        /* Polling and manual verification remain available. */
      })
  }, [autoCheck, order.id, order.paymentEnabled, checkable, token, post, retry])

  async function pay() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await post<{
        reference: string
        paymentUrl: string
        returnToken: string
      }>(`/bookings/${order.id}/payments`, {
        provider: 'VNPAY',
        requestKey: paymentRequestKey(order.id),
        ...(token ? { accessToken: token } : {}),
      })
      const url = new URL(result.paymentUrl)
      if (
        url.origin !== 'https://sandbox.vnpayment.vn' ||
        url.pathname !== '/paymentv2/vpcpay.html'
      )
        throw new Error('Địa chỉ cổng thanh toán chưa hợp lệ.')
      savePaymentReturn(result.reference, result.returnToken)
      clearPaymentRequest(order.id)
      window.location.assign(url.href)
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.code === 'PAYMENT_ATTEMPT_FINISHED'
      )
        clearPaymentRequest(order.id)
      setError(
        cause instanceof Error ? cause.message : 'Chưa thể bắt đầu thanh toán.',
      )
      retry()
    } finally {
      setBusy(false)
    }
  }

  async function refresh() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await post<{
        verified: boolean
        queryErrorCode?: string | null
      }>(
        `/bookings/${order.id}/payments/refresh`,
        token ? { accessToken: token } : {},
      )
      setMessage(
        result.queryErrorCode
          ? `VNPay chưa trả được kết quả đối chiếu (mã ${result.queryErrorCode}). Vui lòng thử lại sau; không thanh toán thêm chỉ vì lỗi truy vấn này.`
          : result.verified
            ? 'Đã kiểm tra kết quả với VNPay.'
            : 'Chưa có kết quả mới từ VNPay. Hệ thống sẽ tiếp tục kiểm tra; bạn không cần thanh toán thêm.',
      )
      retry()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Chưa kiểm tra được kết quả.',
      )
      retry()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="payment-panel" aria-label="Thanh toán VNPay Sandbox">
      <div className="payment-panel-heading">
        <h3>Thanh toán đơn đặt</h3>
        <span className="payment-sandbox">VNPay Sandbox · Thử nghiệm</span>
      </div>
      {paid && (
        <p className="payment-success" role="status">
          Đã thanh toán {money(paid.amount)}.
          {order.status === 'CONFIRMED' && ' Đơn đặt sân đã được xác nhận.'}
        </p>
      )}
      {review && (
        <p className="booking-warning" role="status">
          {review.status === 'SUCCEEDED'
            ? 'VNPay đã ghi nhận thanh toán thành công, nhưng giao dịch cần kiểm tra với đơn đặt.'
            : 'Đang xác minh thanh toán.'}{' '}
          {review.reviewReason} Vui lòng liên hệ chủ sân, không thanh toán thêm
          cho đơn này.
        </p>
      )}
      {!paid && !review && latest && (
        <p
          className={
            latest.status === 'PENDING' ? 'booking-help' : 'booking-warning'
          }
          role="status"
        >
          {names[latest.status]}.
          {latest.status === 'EXPIRED' && !latest.gatewayStatus
            ? ' Kết quả giao dịch chưa được xác minh; hết thời hạn giữ chỗ không khẳng định giao dịch chưa thanh toán.'
            : ''}
          {latest.responseCode &&
          latest.status !== 'PENDING' &&
          reasons[latest.responseCode]
            ? ` ${reasons[latest.responseCode]}`
            : ''}
          {latest.status === 'PENDING'
            ? ' Nếu chưa thanh toán, bạn có thể tiếp tục bằng liên kết cũ khi còn hạn. Nếu đã thanh toán tại VNPay, hãy kiểm tra kết quả trước khi thao tác tiếp.'
            : ''}
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' && !order.paymentEnabled && (
        <p className="booking-help">
          Thanh toán VNPay Sandbox đang tắt. Vui lòng liên hệ người quản lý
          website.
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' &&
        order.paymentEnabled &&
        !review &&
        !paid && (
          <p className="booking-help">
            Thanh toán toàn bộ {money(order.total)} cho các ô giờ trong đơn.
            Thời hạn giữ chỗ không được gia hạn khi chuyển sang VNPay. Sử dụng
            thông tin thanh toán thử nghiệm do VNPay cung cấp.
          </p>
        )}
      <div className="booking-actions">
        {order.canPay && remaining > 0 && !paid && !review && (
          <button
            className="button button-primary"
            disabled={busy}
            onClick={() => {
              void pay()
            }}
          >
            {busy
              ? 'Đang xử lý…'
              : pending
                ? 'Tiếp tục thanh toán'
                : latest
                  ? 'Thử lại thanh toán VNPay'
                  : 'Thanh toán VNPay Sandbox'}
          </button>
        )}
        {order.paymentEnabled && checkable && !paid && (
          <button
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              void refresh()
            }}
          >
            {busy ? 'Đang kiểm tra…' : 'Tôi đã thanh toán — kiểm tra kết quả'}
          </button>
        )}
      </div>
      {order.canPay && remaining > 0 && pending && !review && !paid && (
        <p className="booking-help">
          Tiếp tục thanh toán sẽ mở lại liên kết VNPay đã tạo cho đơn này, không
          tạo giao dịch mới và không bắt đầu lại 10 phút giữ chỗ.
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' && pending && (
        <p className="booking-help">
          Đang chờ kết quả thanh toán nên tạm thời chưa thể bỏ giữ chỗ. Đơn vẫn
          tự hết hạn theo thời gian ban đầu.
        </p>
      )}
      {message && (
        <p className="booking-help" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {order.payments.length > 0 && (
        <details className="payment-history">
          <summary>Lịch sử thanh toán ({order.payments.length})</summary>
          {order.payments.map((payment) => (
            <div key={payment.reference}>
              <strong>
                {names[payment.status]} · {money(payment.amount)}
              </strong>
              <p>Mã tham chiếu: {payment.reference}</p>
              {payment.gatewayTransaction && (
                <p>Mã giao dịch VNPay: {payment.gatewayTransaction}</p>
              )}
              {payment.paidAt && (
                <p>
                  Thời điểm thanh toán: {bookingDate(payment.paidAt)}{' '}
                  {bookingTime(payment.paidAt)}
                </p>
              )}
              {payment.processingStatus === 'NEEDS_REVIEW' && (
                <p>Cần kiểm tra: {payment.reviewReason}</p>
              )}
            </div>
          ))}
        </details>
      )}
    </section>
  )
}
