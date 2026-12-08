import { useCallback, useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { getVenueMap } from '../features/venues/api'
import type { VenueMapItem } from '../features/venues/types'
import { VenueMapCanvas } from '../features/maps/VenueMapCanvas'
import { googleMapsUrl } from '../features/maps/google-maps'
import { useApiResource } from '../lib/useApiResource'
import '../map.css'

const emptyVenues: VenueMapItem[] = []

function Search({
  query,
  submit,
}: {
  query: string
  submit: (value: string) => void
}) {
  const [text, setText] = useState(query)
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(text.trim())
  }
  return (
    <form className="venue-map-search" role="search" onSubmit={search}>
      <label className="sr-only" htmlFor="map-search">
        Tìm cụm sân theo tên hoặc địa chỉ
      </label>
      <input
        id="map-search"
        type="search"
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Tìm tên hoặc địa chỉ…"
      />
      <button type="submit" aria-label="Tìm cụm sân">
        <Icon name="search" />
      </button>
    </form>
  )
}

export default function VenuesMapPage() {
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim(),
    bounds = params.get('bbox') ?? ''
  const rawSelected = params.get('selected') ?? ''
  const requestedId =
    /^[1-9]\d*$/.test(rawSelected) && Number(rawSelected) <= 2147483647
      ? Number(rawSelected)
      : null
  const load = useCallback(
    (signal: AbortSignal) => getVenueMap(query, bounds, signal),
    [query, bounds],
  )
  const { resource, retry } = useApiResource(`map:${query}:${bounds}`, load)
  const venues =
    resource.status === 'success' ? resource.data.items : emptyVenues
  const selected = venues.find((venue) => venue.id === requestedId)
  const [visibleBounds, setVisibleBounds] = useState('')
  const returnTo = `/venues/map${params.size ? `?${params}` : ''}`
  const listParams = new URLSearchParams()
  if (query) listParams.set('q', query)
  const listTo = `/venues${listParams.size ? `?${listParams}` : ''}`
  const select = useCallback(
    (id: number | null) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (id) next.set('selected', String(id))
          else next.delete('selected')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )
  useEffect(() => {
    document.title = 'Bản đồ cụm sân | AdSpBooking'
  }, [])
  function search(value: string) {
    if (value === query && !bounds) {
      retry()
      return
    }
    const next = new URLSearchParams()
    if (value) next.set('q', value)
    setParams(next)
  }
  function filterArea(value: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (value) next.set('bbox', value)
    setParams(next)
  }
  return (
    <section className="container venue-map-page">
      <div className="venue-map-heading">
        <div>
          <p className="eyebrow">TÌM SÂN THEO VỊ TRÍ</p>
          <h1>Khám phá cụm sân cầu lông</h1>
          <p>Tìm sân phù hợp cho buổi chơi tiếp theo.</p>
        </div>
        <nav className="venue-view-switch" aria-label="Cách xem cụm sân">
          <Link to={listTo}>Danh sách</Link>
          <span aria-current="page">
            <Icon name="pin" />
            Bản đồ
          </span>
        </nav>
      </div>
      <div className="venue-map-layout">
        <aside
          className="venue-map-sidebar"
          aria-label="Danh sách cụm sân trên bản đồ"
        >
          <Search key={query} query={query} submit={search} />
          {bounds && (
            <button
              className="venue-map-clear"
              type="button"
              onClick={() => filterArea('')}
            >
              × Bỏ lọc khu vực
            </button>
          )}
          {resource.status === 'loading' && (
            <LoadingState message="Đang tìm các cụm sân…" />
          )}
          {resource.status === 'error' && (
            <ErrorState message={resource.error.message} retry={retry} />
          )}
          {resource.status === 'success' && (
            <>
              <p className="venue-map-count" role="status">
                {resource.data.total} cụm sân có vị trí
                {bounds ? ' trong khu vực' : ''}
              </p>
              {resource.data.truncated && (
                <p className="venue-map-notice">
                  Đang hiển thị {resource.data.limit} cụm sân. Hãy tìm theo tên
                  hoặc thu hẹp khu vực trên bản đồ.
                </p>
              )}
              {!venues.length && (
                <div className="venue-map-empty">
                  <h2>Chưa tìm thấy cụm sân</h2>
                  <p>
                    Thử tên, địa chỉ hoặc khu vực khác. Bạn có thể xem cả các
                    cụm chưa cập nhật vị trí trong danh sách.
                  </p>
                  <Link to={listTo}>Xem danh sách cụm sân →</Link>
                </div>
              )}
              <div className="venue-map-results">
                {venues.map((venue, index) => (
                  <article
                    className={`venue-map-result${selected?.id === venue.id ? ' is-selected' : ''}`}
                    key={venue.id}
                  >
                    <button
                      className="venue-map-select"
                      type="button"
                      aria-pressed={selected?.id === venue.id}
                      onClick={() => select(venue.id)}
                      aria-label={`Chọn ${venue.name} trên bản đồ`}
                    >
                      <span className="venue-map-number">{index + 1}</span>
                      <span>
                        <strong>{venue.name}</strong>
                        <span className="venue-map-address">
                          {venue.address}
                        </span>
                        <span className="venue-map-meta">
                          {venue.courtCount} sân · {venue.activeCourtCount} đang
                          hoạt động
                        </span>
                      </span>
                    </button>
                    <div className="venue-map-result-links">
                      <a
                        href={googleMapsUrl(venue)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Mở ${venue.name} trên Google Maps (tab mới)`}
                      >
                        Google Maps ↗
                      </a>
                      <Link
                        to={`/venues/${venue.id}`}
                        state={{ from: returnTo }}
                      >
                        Xem chi tiết
                      </Link>
                      {venue.activeCourtCount > 0 && (
                        <Link
                          to={`/venues/${venue.id}/booking`}
                          state={{ from: returnTo }}
                        >
                          Đặt sân →
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </aside>
        <div className="venue-map-main">
          <VenueMapCanvas
            venues={venues}
            selectedId={selected?.id ?? null}
            onSelect={select}
            onBounds={setVisibleBounds}
            returnTo={returnTo}
            queryKey={`${query}|${bounds}`}
            bounds={bounds}
          />
          <button
            type="button"
            className="venue-map-area-search"
            disabled={!visibleBounds || resource.status === 'loading'}
            onClick={() => filterArea(visibleBounds)}
          >
            Tìm trong khu vực này
          </button>
        </div>
      </div>
      <div className="venue-map-footer">
        <span role="status">
          {selected
            ? `Đang chọn: ${selected.name}`
            : 'Chọn một ghim hoặc cụm sân để xem thông tin.'}
        </span>
        <span>“Đang hoạt động” không thể hiện khung giờ còn trống.</span>
      </div>
    </section>
  )
}
