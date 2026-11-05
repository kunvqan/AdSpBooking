import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { paymentReturnToken } from '../features/payments/storage'
import { requestJson } from '../lib/api'
import { BookingDetailPage } from './BookingDetailPage'
import { ErrorState, LoadingState } from '../components/RequestState'

type Recovery = {
  bookingId: number
  reference: string
  guestAccessToken?: string
}

function Result({ reference }: { reference: string }) {
  const { post, status, session } = useAuth()
  const [recovery, setRecovery] = useState<Recovery | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    document.title = 'Kết quả thanh toán | AdSpBooking'
    if (status !== 'ready') return
    let active = true
    const token = paymentReturnToken(reference)
    const load = token
      ? post<Recovery>('/payments/vnpay/recover', { returnToken: token })
      : requestJson<Recovery>(`/payments/vnpay/result/${reference}`)
    void load
      .then((value) => {
        if (value.reference !== reference)
          throw new Error('Thông tin giao dịch không khớp.')
        if (active) {
          setRecovery(value)
          setError('')
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Chưa tải được kết quả thanh toán.',
          )
      })
    return () => {
      active = false
    }
  }, [reference, post, status, session?.user?.id, attempt])
  return (
    <>
      <section className="container payment-return">
        <p className="eyebrow">KẾT QUẢ THANH TOÁN SANDBOX</p>
        <h1>Kiểm tra đơn đặt sau thanh toán</h1>
        <p>
          Kết quả hiển thị bên dưới được lấy từ máy chủ. Quay về từ VNPay chưa
          đồng nghĩa đơn đã được xác nhận.
        </p>
        {!recovery && !error && (
          <LoadingState message="Đang xác minh thông tin đơn đặt…" />
        )}
        {status === 'error' && (
          <p className="auth-error">
            Chưa kiểm tra được phiên truy cập. Hãy tải lại trang.
          </p>
        )}
        {error && (
          <>
            <ErrorState
              message={error}
              retry={() => setAttempt((value) => value + 1)}
            />
            <p>
              Khách Guest có thể mở liên kết tra cứu đơn đã lưu. Với đơn của tài
              khoản, hãy đăng nhập lại đúng tài khoản.
            </p>
            <Link
              className="button button-secondary"
              to={`/login?next=${encodeURIComponent(`/payments/result?reference=${reference}`)}`}
            >
              Đăng nhập
            </Link>
            <Link className="button button-secondary" to="/bookings">
              Đơn đặt của tôi
            </Link>
          </>
        )}
      </section>
      {recovery && (
        <BookingDetailPage
          key={recovery.bookingId}
          id={recovery.bookingId}
          accessToken={recovery.guestAccessToken}
          autoCheckPayment
        />
      )}
    </>
  )
}

export function PaymentResultPage() {
  const [params] = useSearchParams()
  const reference = params.get('reference') ?? ''
  if (params.has('error') || !/^ASB[a-f0-9]{32}$/.test(reference))
    return (
      <section className="container payment-return">
        <h1>Chưa xác thực được thông tin quay về</h1>
        <p>
          Thông tin trên đường dẫn không hợp lệ. Hãy mở đơn đặt để kiểm tra kết
          quả; không thanh toán lại chỉ vì trang này báo lỗi.
        </p>
        <Link className="button button-primary" to="/bookings">
          Đơn đặt của tôi
        </Link>
      </section>
    )
  return <Result key={reference} reference={reference} />
}
