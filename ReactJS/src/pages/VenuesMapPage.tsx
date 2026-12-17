import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { getVenueMap } from '../features/venues/api'
import type { VenueMapItem } from '../features/venues/types'
import { VenueMapCanvas } from '../features/maps/VenueMapCanvas'
import { googleMapsUrl } from '../features/maps/google-maps'
import { useApiResource } from '../lib/useApiResource'
import { usePreferences } from '../lib/preferences.context'
import '../map.css'

const emptyVenues: VenueMapItem[] = []

function normalizeProvince(raw: string): string {
  const cleaned = raw.trim()
  if (/^(?:TP\.?\s*HCM|TPHCM|(?:Thành phố|TP\.?)\s*Hồ Chí Minh|Hồ Chí Minh)$/i.test(cleaned)) {
    return 'TP. Hồ Chí Minh'
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Hà Nội|Hà Nội)$/i.test(cleaned)) {
    return 'TP. Hà Nội'
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Đà Nẵng|Đà Nẵng)$/i.test(cleaned)) {
    return 'TP. Đà Nẵng'
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Cần Thơ|Cần Thơ)$/i.test(cleaned)) {
    return 'TP. Cần Thơ'
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Hải Phòng|Hải Phòng)$/i.test(cleaned)) {
    return 'TP. Hải Phòng'
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Huế|Huế)$/i.test(cleaned)) {
    return 'TP. Huế'
  }
  return cleaned.replace(/^Thành phố\s+/i, 'TP. ').replace(/^TP\s+/i, 'TP. ')
}

function parseLocation(address: string): { province: string; ward: string } {
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(
      (part) =>
        Boolean(part) &&
        !/^\d{4,6}$/.test(part) &&
        !/^(?:việt nam|vietnam)$/i.test(part),
    )

  let province = ''
  let district = ''
  let ward = ''

  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]
    if (
      !province &&
      !/^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part) &&
      (/^(?:Tỉnh|TP\.?|Thành phố)\s+/i.test(part) ||
        /^(?:TP\.?\s*HCM|TPHCM|Hồ Chí Minh|Hà Nội|Đà Nẵng|Cần Thơ|Hải Phòng|Huế)$/i.test(
          part,
        ))
    ) {
      province = normalizeProvince(part)
      continue
    }
    if (
      !district &&
      (/^(?:Q\.|Quận|H\.|Huyện|TX\.|Thị xã)\s+/i.test(part) ||
        /^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part))
    ) {
      district = part
        .replace(/^Quận\s+/i, 'Q. ')
        .replace(/^Thành phố\s+/i, 'TP. ')
      continue
    }
    if (!ward && /^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn)\s+/i.test(part)) {
      ward = part
        .replace(/^P\.\s*/i, 'Phường ')
        .replace(/^X\.\s*/i, 'Xã ')
        .replace(/^TT\.\s*/i, 'Thị trấn ')
    }
  }

  // Fallback for province if address ends with a province name without prefix
  if (!province && parts.length > 0) {
    const last = parts[parts.length - 1]
    if (
      !/^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn|Q\.|Quận|H\.|Huyện)\s+/i.test(last)
    ) {
      province = normalizeProvince(last)
    }
  }

  // Disambiguate numbered wards (e.g. "Phường 12") when district is available
  if (ward && /^Phường\s+\d+$/i.test(ward) && district) {
    ward = `${ward} (${district})`
  }

  return { province, ward }
}

function Search({
  query,
  submit,
}: {
  query: string
  submit: (value: string) => void
}) {
  const { t } = usePreferences()
  const [text, setText] = useState(query)
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(text.trim())
  }
  return (
    <form className="venue-map-search" role="search" onSubmit={search}>
      <label className="sr-only" htmlFor="map-search">
        {t('Tìm cụm sân theo tên hoặc địa chỉ', 'Search venue by name or address')}
      </label>
      <input
        id="map-search"
        type="search"
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t('Tìm tên hoặc địa chỉ…', 'Search name or address…')}
      />
      <button type="submit" aria-label={t('Tìm cụm sân', 'Search venues')}>
        <Icon name="search" />
      </button>
    </form>
  )
}

export default function VenuesMapPage() {
  const { t } = usePreferences()
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const bounds = params.get('bbox') ?? ''
  const selectedProvince = (params.get('province') ?? '').trim()
  const selectedWard = (params.get('ward') ?? '').trim()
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

  const parsedItems = useMemo(() => {
    if (resource.status !== 'success') return []
    return resource.data.items.map((venue) => ({
      venue,
      ...parseLocation(venue.address),
    }))
  }, [resource])

  const provinceOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of parsedItems) {
      if (!item.province) continue
      counts.set(item.province, (counts.get(item.province) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [parsedItems])

  const wardOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of parsedItems) {
      if (selectedProvince && item.province !== selectedProvince) continue
      if (!item.ward) continue
      counts.set(item.ward, (counts.get(item.ward) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))
  }, [parsedItems, selectedProvince])

  const venues = useMemo(() => {
    if (!parsedItems.length) return emptyVenues
    return parsedItems
      .filter((item) => {
        if (selectedProvince && item.province !== selectedProvince) return false
        if (selectedWard && item.ward !== selectedWard) return false
        return true
      })
      .map((item) => item.venue)
  }, [parsedItems, selectedProvince, selectedWard])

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
    document.title = t(
      'Bản đồ cụm sân | AdSpBooking',
      'Venue Map | AdSpBooking',
    )
  }, [t])

  function search(value: string) {
    if (value === query && !bounds && !selectedProvince && !selectedWard) {
      retry()
      return
    }
    const next = new URLSearchParams()
    if (value) next.set('q', value)
    if (selectedProvince) next.set('province', selectedProvince)
    if (selectedWard) next.set('ward', selectedWard)
    setParams(next)
  }

  function filterBounds(value: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (selectedProvince) next.set('province', selectedProvince)
    if (selectedWard) next.set('ward', selectedWard)
    if (value) next.set('bbox', value)
    setParams(next)
  }

  function changeProvince(province: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (province) next.set('province', province)
    setParams(next)
  }

  function changeWard(ward: string) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    if (selectedProvince) next.set('province', selectedProvince)
    if (ward) next.set('ward', ward)
    setParams(next)
  }

  const totalInProvince = selectedProvince
    ? parsedItems.filter((item) => item.province === selectedProvince).length
    : parsedItems.length

  return (
    <section className="container venue-map-page">
      <div className="venue-map-heading">
        <div>
          <p className="eyebrow">
            {t('TÌM SÂN THEO VỊ TRÍ', 'DISCOVER BY LOCATION')}
          </p>
          <h1>{t('Khám phá cụm sân cầu lông', 'Badminton Venue Map')}</h1>
          <p>
            {t(
              'Lọc sân theo tỉnh/thành phố và phường/xã cho buổi chơi tiếp theo.',
              'Filter venues by province/city and ward/commune on the map.',
            )}
          </p>
        </div>
        <nav
          className="venue-view-switch"
          aria-label={t('Cách xem cụm sân', 'Venue view mode')}
        >
          <Link to={listTo}>{t('Danh sách', 'List')}</Link>
          <span aria-current="page">
            <Icon name="pin" />
            {t('Bản đồ', 'Map')}
          </span>
        </nav>
      </div>
      <div className="venue-map-layout">
        <aside
          className="venue-map-sidebar"
          aria-label={t('Danh sách cụm sân trên bản đồ', 'Venues on map')}
        >
          <Search key={query} query={query} submit={search} />

          {parsedItems.length > 0 && (
            <div className="venue-area-filter">
              <div className="venue-area-field">
                <label htmlFor="map-province-select">
                  {t('Tỉnh / Thành phố', 'Province / City')}
                </label>
                <select
                  id="map-province-select"
                  value={selectedProvince}
                  onChange={(event) => changeProvince(event.target.value)}
                >
                  <option value="">
                    {t(
                      `Tất cả tỉnh / thành phố (${parsedItems.length})`,
                      `All provinces / cities (${parsedItems.length})`,
                    )}
                  </option>
                  {provinceOptions.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} ({item.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="venue-area-field">
                <label htmlFor="map-ward-select">
                  {t('Phường / Xã', 'Ward / Commune')}
                </label>
                <select
                  id="map-ward-select"
                  value={selectedWard}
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
            </div>
          )}

          {(bounds || selectedProvince || selectedWard) && (
            <div className="venue-map-active-filters">
              {selectedProvince && (
                <button
                  className="venue-map-clear"
                  type="button"
                  onClick={() => changeProvince('')}
                >
                  × {selectedProvince}
                </button>
              )}
              {selectedWard && (
                <button
                  className="venue-map-clear"
                  type="button"
                  onClick={() => changeWard('')}
                >
                  × {selectedWard}
                </button>
              )}
              {bounds && (
                <button
                  className="venue-map-clear"
                  type="button"
                  onClick={() => filterBounds('')}
                >
                  × {t('Bỏ lọc khung bản đồ', 'Clear map area')}
                </button>
              )}
            </div>
          )}

          {resource.status === 'loading' && (
            <LoadingState
              message={t('Đang tìm các cụm sân…', 'Loading venues…')}
            />
          )}
          {resource.status === 'error' && (
            <ErrorState message={resource.error.message} retry={retry} />
          )}
          {resource.status === 'success' && (
            <>
              <p className="venue-map-count" role="status">
                {venues.length}{' '}
                {t('cụm sân có vị trí', venues.length === 1 ? 'venue' : 'venues')}
                {selectedProvince ? ` · ${selectedProvince}` : ''}
                {selectedWard ? ` · ${selectedWard}` : ''}
                {bounds ? t(' trong khung bản đồ', ' in map bounds') : ''}
              </p>
              {resource.data.truncated && (
                <p className="venue-map-notice">
                  {t(
                    `Đang hiển thị ${resource.data.limit} cụm sân. Hãy tìm theo tên hoặc thu hẹp khu vực trên bản đồ.`,
                    `Showing ${resource.data.limit} venues. Search by name or zoom into a smaller area.`,
                  )}
                </p>
              )}
              {!venues.length && (
                <div className="venue-map-empty">
                  <h2>{t('Chưa tìm thấy cụm sân', 'No venues found')}</h2>
                  <p>
                    {t(
                      'Thử tỉnh/thành phố, phường/xã hoặc từ khóa khác. Bạn có thể xem cả các cụm chưa cập nhật vị trí trong danh sách.',
                      'Try a different province, ward, or keyword. You can also check the full venue list.',
                    )}
                  </p>
                  <Link to={listTo}>
                    {t('Xem danh sách cụm sân →', 'View all venues →')}
                  </Link>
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
                      aria-label={t(
                        `Chọn ${venue.name} trên bản đồ`,
                        `Select ${venue.name} on map`,
                      )}
                    >
                      <span className="venue-map-number">{index + 1}</span>
                      <span>
                        <strong>{venue.name}</strong>
                        <span className="venue-map-address">
                          {venue.address}
                        </span>
                        <span className="venue-map-meta">
                          {venue.courtCount} {t('sân', 'courts')} ·{' '}
                          {venue.activeCourtCount}{' '}
                          {t('đang hoạt động', 'active')}
                        </span>
                      </span>
                    </button>
                    <div className="venue-map-result-links">
                      <a
                        href={googleMapsUrl(venue)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Google Maps: ${venue.name}`}
                      >
                        Google Maps ↗
                      </a>
                      <Link
                        to={`/venues/${venue.id}`}
                        state={{ from: returnTo }}
                      >
                        {t('Xem chi tiết', 'Details')}
                      </Link>
                      {venue.activeCourtCount > 0 && (
                        <Link
                          to={`/venues/${venue.id}/booking`}
                          state={{ from: returnTo }}
                        >
                          {t('Đặt sân →', 'Book →')}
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
            queryKey={`${query}|${bounds}|${selectedProvince}|${selectedWard}`}
            bounds={bounds}
          />
          <button
            type="button"
            className="venue-map-area-search"
            disabled={!visibleBounds || resource.status === 'loading'}
            onClick={() => filterBounds(visibleBounds)}
          >
            {t('Tìm trong khu vực này', 'Search this map area')}
          </button>
        </div>
      </div>
      <div className="venue-map-footer">
        <span role="status">
          {selected
            ? `${t('Đang chọn:', 'Selected:')} ${selected.name}`
            : t(
                'Chọn một ghim hoặc cụm sân để xem thông tin.',
                'Select a pin or venue to inspect details.',
              )}
        </span>
        <span>
          {t(
            '“Đang hoạt động” không thể hiện khung giờ còn trống.',
            '"Active" indicates open courts, not live slot availability.',
          )}
        </span>
      </div>
    </section>
  )
}
