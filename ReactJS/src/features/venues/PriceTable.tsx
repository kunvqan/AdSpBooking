import { useCallback } from 'react'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { useApiResource } from '../../lib/useApiResource'
import { money } from '../bookings/types'
import { getCourtPrices } from './api'
import type { CourtPrices } from './types'

function formatPrice(value: string | null) {
  return value === null ? '—' : money(value)
}

export function CourtPricePreview({
  courtId,
  date,
  revision = 0,
}: {
  courtId: number
  date: string
  revision?: number
}) {
  const load = useCallback(
    (signal: AbortSignal) => getCourtPrices(courtId, date, signal),
    [courtId, date],
  )
  const { resource, retry } = useApiResource(
    `prices:${courtId}:${date}:${revision}`,
    load,
  )
  return (
    <div className="prices-result" aria-live="polite">
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải bảng giá…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && <PriceTable prices={resource.data} />}
    </div>
  )
}

export function PriceTable({ prices }: { prices: CourtPrices }) {
  if (prices.periods.length === 0)
    return (
      <div className="request-state">
        <p>Chưa có bảng giá cho ngày đã chọn.</p>
      </div>
    )

  return (
    <>
      <div
        className="table-scroll"
        role="region"
        aria-label="Bảng giá sân"
        tabIndex={0}
      >
        <table className="price-table">
          <caption className="sr-only">
            Giá thuê sân theo khoảng giờ vào ngày {prices.date}
          </caption>
          <thead>
            <tr>
              <th scope="col">Khoảng giờ</th>
              <th scope="col">Giá / giờ</th>
              <th scope="col">Giá / {prices.blockMinutes} phút</th>
              <th scope="col">Áp dụng</th>
            </tr>
          </thead>
          <tbody>
            {prices.periods.map((period) => (
              <tr
                key={`${period.from}-${period.to}`}
                className={period.source === 'date' ? 'special-price' : ''}
              >
                <th scope="row">
                  {period.from}
                  <span className="time-divider">–</span>
                  {period.to}
                </th>
                <td>{formatPrice(period.hourlyRate)}</td>
                <td>{formatPrice(period.blockPrice)}</td>
                <td>
                  <span className={`price-source source-${period.source}`}>
                    {period.source === 'date'
                      ? 'Giá ngày cụ thể'
                      : period.source === 'missing'
                        ? 'Chưa có bảng giá'
                        : 'Giá theo thứ'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-note">
        Giá mỗi {prices.blockMinutes} phút là giá cho một block, không phải tổng
        tiền của cả khoảng giờ trong dòng.
      </p>
    </>
  )
}
