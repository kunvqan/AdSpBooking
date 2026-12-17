import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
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
  const { t } = usePreferences()
  const [recovery, setRecovery] = useState<Recovery | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    document.title = `${t('Kết quả thanh toán', 'Payment Result')} | AdSpBooking`
    if (status !== 'ready') return
    let active = true
    const token = paymentReturnToken(reference)
    const load = token
      ? post<Recovery>('/payments/vnpay/recover', { returnToken: token })
      : requestJson<Recovery>(`/payments/vnpay/result/${reference}`)
    void load
      .then((value) => {
        if (value.reference !== reference)
          throw new Error(
            t('Thông tin giao dịch không khớp.', 'Transaction reference mismatch.'),
          )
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
              : t(
                  'Chưa tải được kết quả thanh toán.',
                  'Unable to load payment result.',
                ),
          )
      })
    return () => {
      active = false
    }
  }, [reference, post, status, session?.user?.id, attempt, t])
  return (
    <>
      <section className="container payment-return">
        <p className="eyebrow">
          {t('VNPay Sandbox · Thử nghiệm', 'VNPay Sandbox · Test Mode')}
        </p>
        <h1>{t('Kết quả thanh toán', 'Payment Result')}</h1>
        {!recovery && !error && status !== 'error' && (
          <LoadingState
            message={t(
              'Đang kiểm tra kết quả thanh toán…',
              'Verifying payment result…',
            )}
          />
        )}
        {status === 'error' && (
          <p className="auth-error">
            {t(
              'Chưa kiểm tra được thông tin đăng nhập. Hãy tải lại trang.',
              'Unable to verify your login session. Please reload the page.',
            )}
          </p>
        )}
        {error && (
          <>
            <ErrorState
              message={error}
              retry={() => setAttempt((value) => value + 1)}
            />
            <p>
              {t(
                'Hãy đăng nhập để xem đơn đặt bằng tài khoản, hoặc mở liên kết tra cứu đã lưu nếu bạn đặt sân không đăng nhập.',
                'Sign in to view account bookings, or open your saved guest lookup link if you booked without signing in.',
              )}
            </p>
            <Link
              className="button button-secondary"
              to={`/login?next=${encodeURIComponent(`/payments/result?reference=${reference}`)}`}
            >
              {t('Đăng nhập', 'Sign In')}
            </Link>
            <Link className="button button-secondary" to="/bookings">
              {t('Đơn đặt của tôi', 'My Bookings')}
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
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const reference = params.get('reference') ?? ''
  if (params.has('error') || !/^ASB[a-f0-9]{32}$/.test(reference))
    return (
      <section className="container payment-return">
        <h1>
          {t(
            'Chưa kiểm tra được kết quả thanh toán',
            'Unable to verify payment result',
          )}
        </h1>
        <p>
          {t(
            'Hãy mở lại đơn đặt để kiểm tra trạng thái trước khi thử thanh toán lại.',
            'Please reopen your booking to check its status before retrying payment.',
          )}
        </p>
        <Link className="button button-primary" to="/bookings">
          {t('Đơn đặt của tôi', 'My Bookings')}
        </Link>
      </section>
    )
  return <Result key={reference} reference={reference} />
}
