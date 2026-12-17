import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { CourtArtwork, VenueCard } from '../features/venues/VenueCard'
import { getVenues } from '../features/venues/api'
import { useApiResource } from '../lib/useApiResource'
import { usePreferences } from '../lib/preferences.context'

function VenueSearch({
  query,
  submit,
}: {
  query: string
  submit: (value: string) => void
}) {
  const { t } = usePreferences()
  const [value, setValue] = useState(query)
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(value.trim())
  }
  return (
    <form className="search-form" onSubmit={search} role="search">
      <label htmlFor="venue-search" className="sr-only">
        {t('Tìm theo tên cụm sân hoặc địa chỉ', 'Search by venue name or address')}
      </label>
      <Icon name="search" />
      <input
        id="venue-search"
        type="search"
        value={value}
        maxLength={100}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t(
          'Tìm tên cụm sân hoặc địa chỉ…',
          'Search venue name or address…',
        )}
      />
      <button type="submit" className="button button-primary">
        {t('Tìm sân', 'Search')}
        <Icon name="arrow" />
      </button>
    </form>
  )
}

export function VenuesPage() {
  const { t } = usePreferences()
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const province = (params.get('province') ?? '').trim()
  const ward = (params.get('ward') ?? '').trim()
  const rawPage = params.get('page') ?? '1'
  const page =
    /^[1-9]\d*$/.test(rawPage) && Number(rawPage) <= 1_000_000
      ? Number(rawPage)
      : 1
  const load = useCallback(
    (signal: AbortSignal) => getVenues(query, page, signal, province, ward),
    [query, page, province, ward],
  )
  const { resource, retry } = useApiResource(
    `venues:${query}:${province}:${ward}:${page}`,
    load,
  )
  const locations = useMemo(
    () => (resource.status === 'success' ? (resource.data.locations ?? []) : []),
    [resource],
  )
  const wardOptions = useMemo(() => {
    if (province) {
      return locations.find((item) => item.province === province)?.wards ?? []
    }
    const counts = new Map<string, number>()
    for (const loc of locations) {
      for (const w of loc.wards) {
        counts.set(w.name, (counts.get(w.name) ?? 0) + w.count)
      }
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))
  }, [locations, province])
  const totalAllLocations = useMemo(
    () => locations.reduce((sum, item) => sum + item.count, 0),
    [locations],
  )
  const totalInProvince = province
    ? (locations.find((item) => item.province === province)?.count ?? 0)
    : totalAllLocations
  const returnTo = `/venues${params.size ? `?${params}` : ''}`
  const mapParams = new URLSearchParams()
  if (query) mapParams.set('q', query)
  if (province) mapParams.set('province', province)
  if (ward) mapParams.set('ward', ward)
  const mapTo = `/venues/map${mapParams.size ? `?${mapParams}` : ''}`

  useEffect(() => {
    document.title = t(
      'Khám phá cụm sân | AdSpBooking',
      'Explore Badminton Venues | AdSpBooking',
    )
  }, [t])

  function search(value: string) {
    if (value === query && page === 1) {
      retry()
      return
    }
    const next = new URLSearchParams()
    if (value) next.set('q', value)
    if (province) next.set('province', province)
    if (ward) next.set('ward', ward)
    setParams(next)
  }

  function changeProvince(nextProvince: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (nextProvince) next.set('province', nextProvince)
    setParams(next)
  }

  function changeWard(nextWard: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (province) next.set('province', province)
    if (nextWard) next.set('ward', nextWard)
    setParams(next)
  }

  function clearAllFilters() {
    setParams(new URLSearchParams())
  }

  function pageLink(value: number) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (province) next.set('province', province)
    if (ward) next.set('ward', ward)
    if (value > 1) next.set('page', String(value))
    return `/venues${next.size ? `?${next}` : ''}`
  }

  return (
    <>
      <section className="discovery-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span />
              {t('MỖI TRẬN ĐẤU, MỘT NIỀM VUI', 'EVERY MATCH, PURE JOY')}
            </p>
            <h1>
              {t('Khám phá cụm sân', 'Discover badminton')}
              <br />
              <em>{t('cầu lông.', 'venues.')}</em>
            </h1>
            <p className="hero-description">
              {t(
                'Tìm địa điểm phù hợp, khám phá các sân và xem bảng giá cho buổi chơi tiếp theo của bạn.',
                'Find the right location, explore available courts, and view hourly rates for your next session.',
              )}
            </p>
          </div>
          <div className="hero-art">
            <CourtArtwork />
            <span className="hero-art-caption">
              {t('SÂN ĐẤU MỚI.', 'NEW COURTS.')}
              <br />
              {t('CẢM HỨNG MỚI.', 'FRESH ENERGY.')}
            </span>
          </div>
        </div>
      </section>
      <section
        className="container discovery-content"
        aria-labelledby="venues-heading"
      >
        <VenueSearch key={query} query={query} submit={search} />
        {locations.length > 0 && (
          <div
            className="venue-home-filters"
            role="region"
            aria-label={t('Lọc cụm sân theo vị trí', 'Filter venues by location')}
          >
            <div className="venue-home-filter-field">
              <label htmlFor="home-province-select">
                {t('Tỉnh / Thành phố', 'Province / City')}
              </label>
              <select
                id="home-province-select"
                value={province}
                onChange={(event) => changeProvince(event.target.value)}
              >
                <option value="">
                  {t(
                    `Tất cả tỉnh / thành phố (${totalAllLocations})`,
                    `All provinces / cities (${totalAllLocations})`,
                  )}
                </option>
                {locations.map((item) => (
                  <option key={item.province} value={item.province}>
                    {item.province} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="venue-home-filter-field">
              <label htmlFor="home-ward-select">
                {t('Phường / Xã', 'Ward / Commune')}
              </label>
              <select
                id="home-ward-select"
                value={ward}
                onChange={(event) => changeWard(event.target.value)}
              >
                <option value="">
                  {t(
                    `Tất cả phường / xã (${totalInProvince})`,
                    `All wards / communes (${totalInProvince})`,
                  )}
                </option>
                {wardOptions.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            {(province || ward || query) && (
              <button
                type="button"
                className="button button-secondary venue-home-filter-clear"
                onClick={clearAllFilters}
              >
                × {t('Xóa lọc', 'Clear')}
              </button>
            )}
          </div>
        )}
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              {t('ĐỊA ĐIỂM CHƠI CẦU LÔNG', 'BADMINTON LOCATIONS')}
            </p>
            <h2 id="venues-heading">
              {query || province || ward
                ? t('Kết quả tìm kiếm', 'Search results')
                : t('Các cụm sân', 'Featured venues')}
            </h2>
          </div>
          <div className="venue-list-map-link">
            <Link className="button button-secondary" to={mapTo}>
              {t('Xem bản đồ', 'Map View')}
            </Link>
            {resource.status === 'success' && (
              <span className="result-count" role="status">
                {resource.data.total}{' '}
                {t('cụm sân', resource.data.total === 1 ? 'venue' : 'venues')}
                {province ? ` · ${province}` : ''}
                {ward ? ` · ${ward}` : ''}
                {query ? ` ${t('cho', 'for')} “${query}”` : ''}
              </span>
            )}
          </div>
        </div>
        <p className="availability-note">
          <span className="status-dot" />
          {t(
            'Xem giờ còn trống trong chi tiết cụm sân.',
            'Check live court availability inside each venue.',
          )}
        </p>
        {resource.status === 'loading' && (
          <LoadingState
            message={t('Đang tìm các cụm sân…', 'Loading badminton venues…')}
          />
        )}
        {resource.status === 'error' && (
          <ErrorState message={resource.error.message} retry={retry} />
        )}
        {resource.status === 'success' && (
          <>
            {resource.data.items.length ? (
              <div className="venue-grid">
                {resource.data.items.map((venue) => (
                  <VenueCard key={venue.id} venue={venue} returnTo={returnTo} />
                ))}
              </div>
            ) : (
              <div className="request-state empty-state">
                <span className="empty-icon">
                  <Icon name="search" />
                </span>
                <h3>
                  {resource.data.total > 0
                    ? t('Trang này không có kết quả', 'No results on this page')
                    : t('Chưa tìm thấy cụm sân', 'No venues found')}
                </h3>
                <p>
                  {resource.data.total > 0
                    ? t(
                        'Hãy quay về trang đầu để xem các cụm sân phù hợp.',
                        'Return to the first page to browse matching venues.',
                      )
                    : query
                      ? t(
                          'Thử tên hoặc địa chỉ khác để tìm sân phù hợp.',
                          'Try a different venue name or address.',
                        )
                      : t(
                          'Danh sách cụm sân sẽ xuất hiện tại đây khi có dữ liệu.',
                          'Venues will appear here once available.',
                        )}
                </p>
                {resource.data.total > 0 ? (
                  <Link to={pageLink(1)} className="button button-secondary">
                    {t('Về trang đầu', 'First page')}
                  </Link>
                ) : (
                  query && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => search('')}
                    >
                      {t('Xóa tìm kiếm', 'Clear search')}
                    </button>
                  )
                )}
              </div>
            )}
            {resource.data.totalPages > 1 &&
              page <= resource.data.totalPages && (
                <nav
                  className="pagination"
                  aria-label={t('Phân trang cụm sân', 'Venue pagination')}
                >
                  {page > 1 ? (
                    <Link
                      className="button button-secondary"
                      to={pageLink(page - 1)}
                      rel="prev"
                    >
                      <Icon name="back" />
                      {t('Trang trước', 'Previous')}
                    </Link>
                  ) : (
                    <button type="button" className="button button-secondary" disabled>
                      {t('Trang trước', 'Previous')}
                    </button>
                  )}
                  <span aria-live="polite">
                    {t('Trang', 'Page')} <strong>{page}</strong> /{' '}
                    {resource.data.totalPages}
                  </span>
                  {page < resource.data.totalPages ? (
                    <Link
                      className="button button-secondary"
                      to={pageLink(page + 1)}
                      rel="next"
                    >
                      {t('Trang sau', 'Next')}
                      <Icon name="arrow" />
                    </Link>
                  ) : (
                    <button type="button" className="button button-secondary" disabled>
                      {t('Trang sau', 'Next')}
                    </button>
                  )}
                </nav>
              )}
          </>
        )}
      </section>
    </>
  )
}
