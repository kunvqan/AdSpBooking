import { bookingDate, bookingTime, cancellationStatusNames } from './types'
import type { CancellationRequest } from './types'

export function CancellationSummary({
  request,
}: {
  request: CancellationRequest
}) {
  return (
    <>
      <h2>Yêu cầu hủy đơn</h2>
      <p role="status">
        <strong>{cancellationStatusNames[request.status]}</strong>
      </p>
      <p>
        <strong>Lý do:</strong> {request.reason}
      </p>
      <p>
        Gửi lúc {bookingTime(request.requestedAt)} ngày{' '}
        {bookingDate(request.requestedAt)}.
      </p>
      {request.decidedAt && (
        <p>
          {request.decidedBy ?? 'Phía sân'} xử lý lúc{' '}
          {bookingTime(request.decidedAt)} ngày {bookingDate(request.decidedAt)}
          .
        </p>
      )}
      {request.response && (
        <p>
          <strong>Phản hồi:</strong> {request.response}
        </p>
      )}
    </>
  )
}
