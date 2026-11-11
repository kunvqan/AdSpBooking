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
        <p className="eyebrow">VNPay Sandbox · Thử nghiệm</p>
        <h1>Kết quả thanh toán</h1>
        {!recovery && !error && status !== 'error' && (
          <LoadingState message="Đang kiểm tra kết quả thanh toán…" />
        )}
        {status === 'error' && (
          <p className="auth-error">
            Chưa kiểm tra được thông tin đăng nhập. Hãy tải lại trang.
          </p>
        )}
        {error && (
          <>
            <ErrorState
              message={error}
              retry={() => setAttempt((value) => value + 1)}
            />
            <p>
              Hãy đăng nhập để xem đơn đặt bằng tài khoản, hoặc mở liên kết tra
              cứu đã lưu nếu bạn đặt sân không đăng nhập.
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
        <h1>Chưa kiểm tra được kết quả thanh toán</h1>
        <p>
          Hãy mở lại đơn đặt để kiểm tra trạng thái trước khi thử thanh toán
          lại.
        </p>
        <Link className="button button-primary" to="/bookings">
          Đơn đặt của tôi
        </Link>
      </section>
    )
  return <Result key={reference} reference={reference} />
}
