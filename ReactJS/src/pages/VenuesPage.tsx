import { useCallback, useEffect, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ErrorState, LoadingState } from '../components/RequestState'
import { CourtArtwork, VenueCard } from '../features/venues/VenueCard'
import { getVenues } from '../features/venues/api'
import { useApiResource } from '../lib/useApiResource'

function VenueSearch({
  query,
  submit,
}: {
  query: string
  submit: (value: string) => void
}) {
  const [value, setValue] = useState(query)
  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    submit(value.trim())
  }
  return (
    <form className="search-form" onSubmit={search} role="search">
      <label htmlFor="venue-search" className="sr-only">
        Tìm theo tên cụm sân hoặc địa chỉ
      </label>
      <Icon name="search" />
      <input
        id="venue-search"
        type="search"
        value={value}
        maxLength={100}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Tìm tên cụm sân hoặc địa chỉ…"
      />
      <button type="submit" className="button button-primary">
        Tìm sân
        <Icon name="arrow" />
      </button>
    </form>
  )
}

export function VenuesPage() {
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const rawPage = params.get('page') ?? '1'
  const page =
    /^[1-9]\d*$/.test(rawPage) && Number(rawPage) <= 1_000_000
      ? Number(rawPage)
      : 1
  const load = useCallback(
    (signal: AbortSignal) => getVenues(query, page, signal),
    [query, page],
  )
  const { resource, retry } = useApiResource(`venues:${query}:${page}`, load)
  const returnTo = `/venues${params.size ? `?${params}` : ''}`

  useEffect(() => {
    document.title = 'Khám phá cụm sân | AdSpBooking'
  }, [])

  function search(value: string) {
    if (value === query && page === 1) {
      retry()
      return
    }
    const next = new URLSearchParams()
    if (value) next.set('q', value)
    setParams(next)
  }

  function pageLink(value: number) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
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
              MỖI TRẬN ĐẤU, MỘT NIỀM VUI
            </p>
            <h1>
              Khám phá cụm sân
              <br />
              <em>cầu lông.</em>
            </h1>
            <p className="hero-description">
              Tìm địa điểm phù hợp, khám phá các sân và xem bảng giá cho buổi
              chơi tiếp theo của bạn.
            </p>
          </div>
          <div className="hero-art">
            <CourtArtwork />
            <span className="hero-art-caption">
              SÂN ĐẤU MỚI.
              <br />
              CẢM HỨNG MỚI.
            </span>
          </div>
        </div>
      </section>
      <section
        className="container discovery-content"
        aria-labelledby="venues-heading"
      >
        <VenueSearch key={query} query={query} submit={search} />
        <div className="section-heading">
          <div>
            <p className="eyebrow">ĐỊA ĐIỂM CHƠI CẦU LÔNG</p>
            <h2 id="venues-heading">
              {query ? 'Kết quả tìm kiếm' : 'Các cụm sân'}
            </h2>
          </div>
          <div className="venue-list-map-link">
            <Link
              className="button button-secondary"
              to={`/venues/map${query ? `?${new URLSearchParams({ q: query })}` : ''}`}
            >
              Xem bản đồ
            </Link>
            {resource.status === 'success' && (
              <span className="result-count" role="status">
                {resource.data.total} cụm sân{query ? ` cho “${query}”` : ''}
              </span>
            )}
          </div>
        </div>
        <p className="availability-note">
          <span className="status-dot" />
          Xem giờ còn trống trong chi tiết cụm sân.
        </p>
        {resource.status === 'loading' && (
          <LoadingState message="Đang tìm các cụm sân…" />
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
                    ? 'Trang này không có kết quả'
                    : 'Chưa tìm thấy cụm sân'}
                </h3>
                <p>
                  {resource.data.total > 0
                    ? 'Hãy quay về trang đầu để xem các cụm sân phù hợp.'
                    : query
                      ? 'Thử tên hoặc địa chỉ khác để tìm sân phù hợp.'
                      : 'Danh sách cụm sân sẽ xuất hiện tại đây khi có dữ liệu.'}
                </p>
                {resource.data.total > 0 ? (
                  <Link to={pageLink(1)} className="button button-secondary">
                    Về trang đầu
                  </Link>
                ) : (
                  query && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => search('')}
                    >
                      Xóa tìm kiếm
                    </button>
                  )
                )}
              </div>
            )}
            {resource.data.totalPages > 1 &&
              page <= resource.data.totalPages && (
                <nav className="pagination" aria-label="Phân trang cụm sân">
                  {page > 1 ? (
                    <Link
                      className="button button-secondary"
                      to={pageLink(page - 1)}
                      rel="prev"
                    >
                      <Icon name="back" />
                      Trang trước
                    </Link>
                  ) : (
                    <button className="button button-secondary" disabled>
                      Trang trước
                    </button>
                  )}
                  <span aria-live="polite">
                    Trang <strong>{page}</strong> / {resource.data.totalPages}
                  </span>
                  {page < resource.data.totalPages ? (
                    <Link
                      className="button button-secondary"
                      to={pageLink(page + 1)}
                      rel="next"
                    >
                      Trang sau
                      <Icon name="arrow" />
                    </Link>
                  ) : (
                    <button className="button button-secondary" disabled>
                      Trang sau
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
