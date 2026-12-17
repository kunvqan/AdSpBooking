import { useCallback } from 'react'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { usePreferences } from '../../lib/preferences.context'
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
  const { t } = usePreferences()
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
        <LoadingState message={t('Đang tải bảng giá…', 'Loading price table…')} />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && <PriceTable prices={resource.data} />}
    </div>
  )
}

export function PriceTable({ prices }: { prices: CourtPrices }) {
  const { t } = usePreferences()
  if (prices.periods.length === 0)
    return (
      <div className="request-state">
        <p>
          {t(
            'Chưa có bảng giá cho ngày đã chọn.',
            'No pricing configured for the selected date.',
          )}
        </p>
      </div>
    )

  return (
    <>
      <div
        className="table-scroll"
        role="region"
        aria-label={t('Bảng giá sân', 'Court pricing table')}
        tabIndex={0}
      >
        <table className="price-table">
          <caption className="sr-only">
            {t(
              `Giá thuê sân theo khoảng giờ vào ngày ${prices.date}`,
              `Hourly court pricing for ${prices.date}`,
            )}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t('Khoảng giờ', 'Time range')}</th>
              <th scope="col">{t('Giá / giờ', 'Price / hour')}</th>
              <th scope="col">
                {t(`Giá / ${prices.blockMinutes} phút`, `Price / ${prices.blockMinutes} min`)}
              </th>
              <th scope="col">{t('Áp dụng', 'Applied rule')}</th>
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
                      ? t('Giá ngày cụ thể', 'Special date rate')
                      : period.source === 'missing'
                        ? t('Chưa có bảng giá', 'No rate set')
                        : t('Giá theo thứ', 'Weekday rate')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-note">
        {t(
          `Giá mỗi ${prices.blockMinutes} phút là giá cho một block, không phải tổng tiền của cả khoảng giờ trong dòng.`,
          `Price per ${prices.blockMinutes} minutes is for a single slot block, not the total of the entire time range shown in the row.`,
        )}
      </p>
    </>
  )
}
