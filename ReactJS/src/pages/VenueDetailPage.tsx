import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { CourtArtwork } from '../features/venues/VenueCard'
import { PriceTable } from '../features/venues/PriceTable'
import {
  getCourtPrices,
  getVenue,
  getManagedVenue,
} from '../features/venues/api'
import type { Court, VenueDetail } from '../features/venues/types'
import { ApiError } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { NotFoundPage } from './NotFoundPage'
import { venueReturnTo } from '../features/maps/map-state'

function todayIn(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

function courtStatus(status: string) {
  if (status === 'ACTIVE') return 'Đang hoạt động'
  if (status === 'MAINTENANCE') return 'Đang bảo trì'
  if (status === 'INACTIVE' || status === 'CLOSED') return 'Ngừng hoạt động'
  return 'Chưa xác định trạng thái'
}

function Prices({ court, date }: { court: Court; date: string }) {
  const load = useCallback(
    (signal: AbortSignal) => getCourtPrices(court.id, date, signal),
    [court.id, date],
  )
  const { resource, retry } = useApiResource(`prices:${court.id}:${date}`, load)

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

function VenueContent({
  venue,
  backTo,
  canBook,
}: {
  venue: VenueDetail
  backTo: string
  canBook: boolean
}) {
  const [courtId, setCourtId] = useState(
    (venue.courts.find((court) => court.status === 'ACTIVE') ?? venue.courts[0])
      ?.id,
  )
  const [date, setDate] = useState(() => todayIn(venue.timeZone))
  const court = venue.courts.find((item) => item.id === courtId)
  const activeCount = venue.courts.filter(
    (item) => item.status === 'ACTIVE',
  ).length

  useEffect(() => {
    document.title = `${venue.name} | AdSpBooking`
  }, [venue.name])

  return (
    <div className="container detail-content">
      <Link className="back-link" to={backTo}>
        <Icon name="back" />
        {backTo.startsWith('/venues/map')
          ? 'Bản đồ cụm sân'
          : 'Danh sách cụm sân'}
      </Link>
      <section className="venue-overview" aria-labelledby="venue-title">
        <div className="venue-overview-copy">
          <p className="eyebrow">CỤM SÂN / CẦU LÔNG</p>
          <h1 id="venue-title">{venue.name}</h1>
          <p className="address">
            <Icon name="pin" />
            <span>{venue.address}</span>
          </p>
          <div className="overview-facts">
            <span>
              <Icon name="clock" />
              {venue.opensAt} – {venue.closesAt}
            </span>
            <span>
              <Icon name="court" />
              {venue.courts.length} sân
            </span>
          </div>
          <span className="overview-active">
            <span className="status-dot" />
            {activeCount} sân đang hoạt động
          </span>
        </div>
        <div className="venue-overview-art">
          <CourtArtwork variant={venue.id} />
          <span className="artwork-caption">KHÔNG GIAN CHO NHỮNG TRẬN CẦU</span>
        </div>
      </section>
      <div className="detail-grid">
        <section className="courts-panel" aria-labelledby="courts-heading">
          <div className="panel-heading">
            <p className="eyebrow">KHÁM PHÁ KHÔNG GIAN</p>
            <h2 id="courts-heading">Các sân trong cụm</h2>
          </div>
          <p className="muted">Chọn một sân để xem bảng giá.</p>
          {venue.courts.length ? (
            <ul className="court-list">
              {venue.courts.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`court-choice ${item.id === courtId ? 'is-selected' : ''}`}
                    aria-pressed={item.id === courtId}
                    onClick={() => setCourtId(item.id)}
                  >
                    <span className="court-choice-icon">
                      <Icon name="court" />
                    </span>
                    <span className="court-choice-copy">
                      <strong>{item.name}</strong>
                      <span
                        className={
                          item.status === 'ACTIVE'
                            ? 'court-active'
                            : 'court-unavailable'
                        }
                      >
                        <span className="status-dot" />
                        {courtStatus(item.status)}
                      </span>
                    </span>
                    <span className="selection-indicator" aria-hidden="true">
                      {item.id === courtId ? '✓' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="inline-notice">
              Cụm sân chưa cập nhật danh sách sân.
            </p>
          )}
          <p className="court-footnote">
            Trạng thái hoạt động không thể hiện lịch còn trống.
          </p>
        </section>
        <section className="pricing-panel" aria-labelledby="pricing-heading">
          <div className="panel-heading pricing-heading">
            <div>
              <p className="eyebrow">LÊN KẾ HOẠCH BUỔI CHƠI</p>
              <h2 id="pricing-heading">Bảng giá thuê sân</h2>
            </div>
            <span className="view-only-tag">Thông tin giá</span>
          </div>
          {court ? (
            <>
              <div className="price-controls">
                <div className="form-field">
                  <label htmlFor="price-court">Sân</label>
                  <select
                    id="price-court"
                    value={courtId}
                    onChange={(event) => setCourtId(Number(event.target.value))}
                  >
                    {venue.courts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {courtStatus(item.status)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="price-date">Ngày chơi / xem giá</label>
                  <input
                    id="price-date"
                    type="date"
                    value={date}
                    min="0001-01-01"
                    max="9999-12-31"
                    onChange={(event) => setDate(event.target.value)}
                    aria-describedby="price-date-note"
                  />
                </div>
              </div>
              <p id="price-date-note" className="date-note">
                {validDate(date) &&
                  `Giá ngày ${date.split('-').reverse().join('/')} · `}
                Giờ Việt Nam (UTC+7).
              </p>
              {court.status !== 'ACTIVE' && (
                <p className="inline-notice maintenance-notice">
                  {court.name}: {courtStatus(court.status).toLowerCase()}. Bạn
                  vẫn có thể tham khảo bảng giá.
                </p>
              )}
              {validDate(date) ? (
                <Prices court={court} date={date} />
              ) : (
                <p className="inline-notice" role="alert">
                  Vui lòng chọn ngày hợp lệ để xem bảng giá.
                </p>
              )}
            </>
          ) : (
            <div className="request-state">
              <p>Chưa có sân để tra cứu bảng giá.</p>
            </div>
          )}
          <div className="pricing-notice">
            <Icon name="clock" />
            <p>
              {canBook
                ? 'Mở lịch trực quan để chọn các ô còn trống và thêm vào đơn đặt.'
                : 'Bảng giá dùng để tham khảo chi phí, không thể hiện lịch còn trống của sân.'}
            </p>
          </div>
        </section>
      </div>
      {canBook && (
        <div className="venue-booking-entry">
          <div>
            <h2>Chọn giờ chơi theo lịch trực quan</h2>
            <p>
              Xem các sân trong cùng một bảng, chọn nhiều ô giờ và giữ chỗ 10
              phút.
            </p>
          </div>
          <Link
            className="button button-primary"
            to={`/venues/${venue.id}/booking${validDate(date) ? `?date=${date}` : ''}`}
            state={{ from: backTo }}
          >
            Đặt lịch trực quan
          </Link>
        </div>
      )}
    </div>
  )
}

export function VenueDetailPage({
  id,
  managed = false,
}: {
  id: string
  managed?: boolean
}) {
  const location = useLocation()
  const from: unknown = location.state?.from
  const backTo = managed ? '/management' : venueReturnTo(from)
  const validId = /^[1-9]\d*$/.test(id) && Number(id) <= 2_147_483_647
  const load = useCallback(
    (signal: AbortSignal) =>
      validId
        ? (managed ? getManagedVenue : getVenue)(Number(id), signal)
        : Promise.reject(new ApiError(400, 'Mã cụm sân không hợp lệ.')),
    [id, validId, managed],
  )
  const { resource, retry } = useApiResource(`venue:${managed}:${id}`, load)

  if (
    !validId ||
    (resource.status === 'error' &&
      resource.error instanceof ApiError &&
      [400, 404].includes(resource.error.status))
  )
    return <NotFoundPage venue backTo={backTo} />
  if (resource.status === 'loading')
    return (
      <div className="container detail-content">
        <LoadingState message="Đang tải thông tin cụm sân…" />
      </div>
    )
  if (resource.status === 'error')
    return (
      <div className="container detail-content">
        <Link to={backTo} className="back-link">
          <Icon name="back" />
          {backTo.startsWith('/venues/map')
            ? 'Bản đồ cụm sân'
            : 'Danh sách cụm sân'}
        </Link>
        <ErrorState message={resource.error.message} retry={retry} />
      </div>
    )
  return (
    <VenueContent venue={resource.data} backTo={backTo} canBook={!managed} />
  )
}
