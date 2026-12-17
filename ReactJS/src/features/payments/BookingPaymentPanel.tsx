import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import type { Booking } from '../bookings/types'
import { bookingDate, bookingTime, money } from '../bookings/types'
import { ApiError } from '../../lib/api'
import {
  clearPaymentRequest,
  paymentRequestKey,
  savePaymentReturn,
} from './storage'

const namesVi = {
  PENDING: 'Chờ thanh toán / xác nhận kết quả',
  SUCCEEDED: 'Thanh toán thành công',
  FAILED: 'Thanh toán thất bại',
  CANCELLED: 'Đã hủy giao dịch',
  EXPIRED: 'Hết hạn thanh toán',
}
const namesEn = {
  PENDING: 'Pending payment / verification',
  SUCCEEDED: 'Payment succeeded',
  FAILED: 'Payment failed',
  CANCELLED: 'Transaction cancelled',
  EXPIRED: 'Payment expired',
}
const reasonsVi: Record<string, string> = {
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
const reasonsEn: Record<string, string> = {
  '09': 'Card or account is not registered for Internet Banking.',
  '10': 'Authentication details entered incorrectly too many times.',
  '11': 'Payment session timed out.',
  '12': 'Card or account is locked.',
  '13': 'Invalid payment OTP.',
  '24': 'You cancelled the transaction at the payment gateway.',
  '51': 'Insufficient account balance.',
  '65': 'Daily transaction limit exceeded.',
  '75': 'Issuing bank is under maintenance.',
  '79': 'Payment password entered incorrectly too many times.',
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
  const { t, lang } = usePreferences()
  const names = lang === 'en' ? namesEn : namesVi
  const reasons = lang === 'en' ? reasonsEn : reasonsVi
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
        throw new Error(
          t(
            'Địa chỉ cổng thanh toán chưa hợp lệ.',
            'Invalid payment gateway URL.',
          ),
        )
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
        cause instanceof Error
          ? cause.message
          : t('Chưa thể bắt đầu thanh toán.', 'Unable to start payment.'),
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
          ? t(
              `VNPay chưa trả được kết quả đối chiếu (mã ${result.queryErrorCode}). Vui lòng thử lại sau; không thanh toán thêm chỉ vì lỗi truy vấn này.`,
              `VNPay did not return a verification result (code ${result.queryErrorCode}). Please try again later; do not pay again due to this query error.`,
            )
          : result.verified
            ? t(
                'Đã kiểm tra kết quả với VNPay.',
                'Payment status verified with VNPay.',
              )
            : t(
                'Chưa có kết quả mới từ VNPay. Hệ thống sẽ tiếp tục kiểm tra; bạn không cần thanh toán thêm.',
                'No new result from VNPay yet. We will keep checking; no need to pay again.',
              ),
      )
      retry()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa kiểm tra được kết quả.', 'Unable to check payment result.'),
      )
      retry()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="payment-panel"
      aria-label={t('Thanh toán đơn đặt', 'Booking payment')}
    >
      <div className="payment-panel-heading">
        <h3>{t('Thanh toán đơn đặt', 'Booking Payment')}</h3>
        <span className="payment-sandbox">
          {t(
            'VNPay Sandbox · Chỉ dùng thông tin thử nghiệm',
            'VNPay Sandbox · Test credentials only',
          )}
        </span>
      </div>
      {paid && (
        <p className="payment-success" role="status">
          {t('Đã thanh toán', 'Paid')} {money(paid.amount)}.
          {order.status === 'CONFIRMED' &&
            t(
              ' Đơn đặt sân đã được xác nhận.',
              ' Your court booking is confirmed.',
            )}
        </p>
      )}
      {review && (
        <p className="booking-warning" role="status">
          {review.status === 'SUCCEEDED'
            ? t(
                'VNPay đã ghi nhận thanh toán thành công, nhưng giao dịch cần kiểm tra với đơn đặt.',
                'VNPay recorded a successful payment, but it requires manual review for this booking.',
              )
            : t('Đang xác minh thanh toán.', 'Verifying payment.')}{' '}
          {review.reviewReason}{' '}
          {t(
            'Vui lòng liên hệ chủ sân, không thanh toán thêm cho đơn này.',
            'Please contact the venue owner and do not pay again for this booking.',
          )}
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
            ? t(
                ' Kết quả giao dịch chưa được xác minh; hết thời hạn giữ chỗ không khẳng định giao dịch chưa thanh toán.',
                ' Transaction result is unverified; hold expiration does not confirm non-payment.',
              )
            : ''}
          {latest.responseCode &&
          latest.status !== 'PENDING' &&
          reasons[latest.responseCode]
            ? ` ${reasons[latest.responseCode]}`
            : ''}
          {latest.status === 'PENDING'
            ? t(
                ' Nếu đã thanh toán, hãy kiểm tra kết quả trước khi thử lại.',
                ' If you have already paid, check the status before retrying.',
              )
            : ''}
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' && !order.paymentEnabled && (
        <p className="booking-help">
          {t(
            'Thanh toán qua VNPay hiện chưa khả dụng.',
            'VNPay payment is currently unavailable.',
          )}
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' &&
        order.paymentEnabled &&
        !review &&
        !paid && (
          <p className="booking-help">
            {t('Số tiền cần thanh toán:', 'Amount due:')} {money(order.total)}.{' '}
            {t(
              'Hãy thanh toán trước khi hết hạn giữ chỗ.',
              'Please complete payment before the hold expires.',
            )}
          </p>
        )}
      <div className="booking-actions">
        {order.canPay && remaining > 0 && !paid && !review && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy}
            onClick={() => {
              void pay()
            }}
          >
            {busy
              ? t('Đang xử lý…', 'Processing…')
              : pending
                ? t('Tiếp tục thanh toán', 'Continue payment')
                : latest
                  ? t('Thử lại thanh toán VNPay', 'Retry VNPay payment')
                  : t('Thanh toán qua VNPay', 'Pay with VNPay')}
          </button>
        )}
        {order.paymentEnabled && checkable && !paid && (
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={() => {
              void refresh()
            }}
          >
            {busy
              ? t('Đang kiểm tra…', 'Checking…')
              : t(
                  'Tôi đã thanh toán — kiểm tra kết quả',
                  'I already paid — verify status',
                )}
          </button>
        )}
      </div>
      {order.canPay && remaining > 0 && pending && !review && !paid && (
        <p className="booking-help">
          {t(
            'Tiếp tục dùng liên kết hiện tại, không tạo giao dịch mới.',
            'Continues with the current payment link without creating a duplicate transaction.',
          )}
        </p>
      )}
      {order.status === 'PENDING_PAYMENT' && pending && (
        <p className="booking-help">
          {t(
            'Bạn chưa thể bỏ giữ chỗ trong lúc chờ kết quả thanh toán.',
            'You cannot release the hold while waiting for payment verification.',
          )}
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
          <summary>
            {t('Lịch sử thanh toán', 'Payment history')} ({order.payments.length})
          </summary>
          {order.payments.map((payment) => (
            <div key={payment.reference}>
              <strong>
                {names[payment.status]} · {money(payment.amount)}
              </strong>
              <p>
                {t('Mã tham chiếu:', 'Reference:')} {payment.reference}
              </p>
              {payment.gatewayTransaction && (
                <p>
                  {t('Mã giao dịch VNPay:', 'VNPay transaction ID:')}{' '}
                  {payment.gatewayTransaction}
                </p>
              )}
              {payment.paidAt && (
                <p>
                  {t('Thời điểm thanh toán:', 'Paid at:')}{' '}
                  {bookingDate(payment.paidAt)} {bookingTime(payment.paidAt)}
                </p>
              )}
              {payment.processingStatus === 'NEEDS_REVIEW' && (
                <p>
                  {t('Cần kiểm tra:', 'Needs review:')} {payment.reviewReason}
                </p>
              )}
            </div>
          ))}
        </details>
      )}
    </section>
  )
}
