import { usePreferences } from '../../lib/preferences.context'
import { bookingDate, bookingTime } from './types'
import type { CancellationRequest } from './types'

export function CancellationSummary({
  request,
}: {
  request: CancellationRequest
}) {
  const { t, cancellationStatusLabel } = usePreferences()
  return (
    <>
      <h2>{t('Yêu cầu hủy đơn', 'Cancellation Request')}</h2>
      <p role="status">
        <strong>{cancellationStatusLabel(request.status)}</strong>
      </p>
      <p>
        <strong>{t('Lý do:', 'Reason:')}</strong> {request.reason}
      </p>
      <p>
        {t('Gửi lúc', 'Requested at')} {bookingTime(request.requestedAt)}{' '}
        {t('ngày', 'on')} {bookingDate(request.requestedAt)}.
      </p>
      {request.decidedAt && (
        <p>
          {request.decidedBy ?? t('Phía sân', 'Venue staff')}{' '}
          {t('xử lý lúc', 'processed at')} {bookingTime(request.decidedAt)}{' '}
          {t('ngày', 'on')} {bookingDate(request.decidedAt)}.
        </p>
      )}
      {request.response && (
        <p>
          <strong>{t('Phản hồi:', 'Response:')}</strong> {request.response}
        </p>
      )}
    </>
  )
}
