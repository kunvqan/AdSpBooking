import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { CourtArtwork } from '../features/venues/VenueCard'
import { CourtPricePreview } from '../features/venues/PriceTable'
import { CourtManagement } from '../features/venues/CourtManagement'
import { courtStatus } from '../features/venues/court-status'
import { useAuth } from '../features/auth/auth.context'
import { getVenue, getManagedVenue, imageUrl } from '../features/venues/api'
import type { VenueDetail } from '../features/venues/types'
import { ApiError } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { NotFoundPage } from './NotFoundPage'
import { venueReturnTo } from '../features/maps/map-state'
import { googleMapsUrl } from '../features/maps/google-maps'
import { VenueProfileForm } from '../features/venues/VenueProfileForm'
import { VenueChat } from '../features/chat/VenueChat'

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

function VenueContent({
  venue,
  backTo,
  canBook,
  canManage,
  canEditProfile,
  reload,
}: {
  venue: VenueDetail
  backTo: string
  canBook: boolean
  canManage: boolean
  canEditProfile: boolean
  reload: () => void
}) {
  const auth = useAuth()
  const [photoIndex, setPhotoIndex] = useState(0)
  const index = Math.min(photoIndex, venue.images.length - 1)
  const photo = venue.images[index]
  const [editing, setEditing] = useState(false),
    [publishing, setPublishing] = useState(false),
    [profileError, setProfileError] = useState('')
  async function publish() {
    setPublishing(true)
    setProfileError('')
    try {
      await auth.post(
        `/management/venues/${venue.id}/publication`,
        { published: !venue.published },
        'PATCH',
      )
      reload()
    } catch (cause) {
      setProfileError(
        cause instanceof Error
          ? cause.message
          : 'Chưa thay đổi được trạng thái công khai.',
      )
    } finally {
      setPublishing(false)
    }
  }
  const [courts, setCourts] = useState(venue.courts)
  const [courtId, setCourtId] = useState(
    (courts.find((court) => court.status === 'ACTIVE') ?? courts[0])?.id,
  )
  const [date, setDate] = useState(() => todayIn(venue.timeZone))
  const court = venue.courts.find((item) => item.id === courtId)
  const activeCount = courts.filter((item) => item.status === 'ACTIVE').length

  useEffect(() => {
    document.title = `${venue.name} | AdSpBooking`
  }, [venue.name])

  return (
    <div className="container detail-content">
      <Link className="back-link" to={backTo}>
        <Icon name="back" />
        {backTo === '/management'
          ? 'Quản lý cụm sân'
          : backTo.startsWith('/venues/map')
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
          {venue.phone && (
            <p>
              Liên hệ: <a href={`tel:${venue.phone}`}>{venue.phone}</a>
            </p>
          )}
          <a
            className="button button-secondary venue-google-maps"
            href={googleMapsUrl(venue)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Mở ${venue.name} trên Google Maps (tab mới)`}
          >
            <Icon name="pin" /> Mở Google Maps ↗
          </a>
          <div className="overview-facts">
            <span>
              <Icon name="clock" />
              {venue.opensAt} – {venue.closesAt}
            </span>
            <span>
              <Icon name="court" />
              {courts.length} sân
            </span>
          </div>
          <span className="overview-active">
            <span className="status-dot" />
            {activeCount} sân đang hoạt động
          </span>
        </div>
        <div className="venue-overview-art">
          {photo ? (
            <a href={imageUrl(photo.url)} target="_blank" rel="noopener noreferrer">
            <img
              className="venue-hero-photo"
              src={imageUrl(photo.url)}
              alt={`${venue.name} — ảnh ${index + 1}`}
            />
            </a>
          ) : (
            <CourtArtwork variant={venue.id} />
          )}
          {venue.images.length > 1 && (
            <div className="venue-photo-controls">
              <button type="button" aria-label="Ảnh trước" onClick={() => setPhotoIndex((index - 1 + venue.images.length) % venue.images.length)}>‹</button>
              <span aria-live="polite">{index + 1} / {venue.images.length}</span>
              <button type="button" aria-label="Ảnh tiếp theo" onClick={() => setPhotoIndex((index + 1) % venue.images.length)}>›</button>
            </div>
          )}
        </div>
      </section>
      {canEditProfile && venue.managers && (
        <section className="application-card venue-managers-panel">
          <div className="report-section-head">
            <h2>Nhân sự phụ trách cụm sân</h2>
            {auth.session?.user?.role === 'ADMIN' && (
              <Link className="button button-secondary" to="/admin/users">
                Quản lý phân quyền →
              </Link>
            )}
          </div>
          {venue.managers.length ? (
            <div className="venue-managers-grid">
              {(['OWNER', 'STAFF'] as const).map((roleKey) => {
                const people = venue.managers!.filter(
                  (person) => person.role === roleKey,
                )
                return (
                  <div className="venue-managers-group" key={roleKey}>
                    <h3>
                      {roleKey === 'OWNER'
                        ? `Chủ sân (${people.length})`
                        : `Nhân viên sân (${people.length})`}
                    </h3>
                    {people.length ? (
                      <ul className="venue-managers-list">
                        {people.map((person) => (
                          <li key={person.id}>
                            <div className="venue-manager-item">
                              <strong>{person.name}</strong>
                              <span
                                className={`role-chip ${person.blocked ? 'role-blocked' : `role-${roleKey.toLowerCase()}`}`}
                              >
                                {person.blocked
                                  ? 'Đã khóa'
                                  : roleKey === 'OWNER'
                                    ? 'Chủ sân'
                                    : 'Nhân viên'}
                              </span>
                            </div>
                            <small>
                              {person.email}
                              {person.phone ? ` · ${person.phone}` : ''}
                            </small>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">Chưa phân công.</p>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="muted">
              Chưa có chủ sân hoặc nhân viên nào được phân công vào cụm sân này.
            </p>
          )}
        </section>
      )}
      {canEditProfile && (
        <section className="application-card">
          <h2>Thông tin và hiển thị cụm sân</h2>
          <p>
            {venue.published
              ? 'Cụm đang công khai với khách.'
              : 'Cụm đang ẩn. Thêm sân hoạt động và ít nhất một khung giá trước khi bật công khai.'}
          </p>
          {profileError && (
            <p className="auth-error" role="alert">
              {profileError}
            </p>
          )}
          <div className="managed-booking-actions">
            <button
              type="button"
              className="button button-secondary"
              disabled={editing || publishing}
              onClick={() => setEditing(true)}
            >
              Sửa thông tin cụm sân
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={editing || publishing}
              onClick={() => void publish()}
            >
              {publishing
                ? 'Đang cập nhật…'
                : venue.published
                  ? 'Ẩn khỏi danh sách khách'
                  : 'Bật công khai'}
            </button>
          </div>
          {editing && (
            <VenueProfileForm
              initial={{
                name: venue.name,
                address: venue.address,
                phone: venue.phone ?? '',
                images: venue.images,
                longitude: venue.kinhDo,
                latitude: venue.viDo,
              }}
              cancel={() => setEditing(false)}
              save={async (payload) => {
                await auth.post(
                  `/management/venues/${venue.id}`,
                  payload,
                  'PATCH',
                )
                setEditing(false)
                reload()
              }}
            />
          )}
        </section>
      )}
      {canManage ? (
        <CourtManagement
          venueId={venue.id}
          courts={courts}
          opensAt={venue.opensAt}
          closesAt={venue.closesAt}
          blockMinutes={venue.blockMinutes}
          date={date}
          onDateChange={setDate}
          onCourtSaved={(updated) =>
            setCourts((current) =>
              current.some((item) => item.id === updated.id)
                ? current.map((item) =>
                    item.id === updated.id ? updated : item,
                  )
                : [...current, updated],
            )
          }
        />
      ) : (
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
                      onChange={(event) =>
                        setCourtId(Number(event.target.value))
                      }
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
                  <CourtPricePreview courtId={court.id} date={date} />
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
          </section>
        </div>
      )}
      {canBook && (!auth.session?.user || auth.session.user.role === 'CUSTOMER') && (
        <VenueChat key={`${venue.id}:${auth.session?.user?.id ?? 'guest'}`} venueId={venue.id} venueName={venue.name} />
      )}
      {canBook && (
        <div className="venue-booking-entry">
          <h2>Xem giờ còn trống và đặt sân</h2>
          <Link
            className="button button-primary"
            to={`/venues/${venue.id}/booking${validDate(date) ? `?date=${date}` : ''}`}
            state={{ from: backTo }}
          >
            Đặt lịch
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
  const auth = useAuth()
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
    <VenueContent
      venue={resource.data}
      backTo={backTo}
      canBook={!managed}
      canManage={managed && auth.session?.user?.role === 'OWNER'}
      canEditProfile={
        managed && ['OWNER', 'ADMIN'].includes(auth.session?.user?.role ?? '')
      }
      reload={retry}
    />
  )
}
