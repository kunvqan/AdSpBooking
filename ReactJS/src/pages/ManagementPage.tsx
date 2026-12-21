import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { managementBookingsPath } from '../features/bookings/management'
import { parseLocation } from '../features/maps/map-state'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import {
  ErrorState,
  LoadingState,
  PaginationBar,
} from '../components/RequestState'
import type { VenueSummary } from '../features/venues/types'
import { usePreferences } from '../lib/preferences.context'

const PAGE_SIZE = 9
const emptyItems: VenueSummary[] = []

export function ManagementPage() {
  const auth = useAuth()
  const { t, roleLabel } = usePreferences()
  const user = auth.session?.user
  const isAdmin = user?.role === 'ADMIN'
  const [removing, setRemoving] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [province, setProvince] = useState('')
  const [ward, setWard] = useState('')
  const [visibility, setVisibility] = useState<'all' | 'published' | 'hidden'>(
    'all',
  )
  const [staffing, setStaffing] = useState<'all' | 'no-owner' | 'no-staff'>(
    'all',
  )
  const [page, setPage] = useState(1)

  useEffect(() => {
    document.title = `${t('Quản lý cụm sân', 'Managed Venues')} | AdSpBooking`
  }, [t])

  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<{ items: VenueSummary[] }>('/management/venues', signal),
    [],
  )
  const { resource, retry } = useApiResource(`management:${user?.id}`, load)

  const allItems =
    resource.status === 'success' ? resource.data.items : emptyItems

  const annotated = useMemo(
    () =>
      allItems.map((venue) => ({
        venue,
        loc: parseLocation(venue.address),
      })),
    [allItems],
  )

  const provinceOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of annotated) {
      if (item.loc.province)
        counts.set(item.loc.province, (counts.get(item.loc.province) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [annotated])

  const wardOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of annotated) {
      if (province && item.loc.province !== province) continue
      if (item.loc.ward)
        counts.set(item.loc.ward, (counts.get(item.loc.ward) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))
  }, [annotated, province])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return annotated
      .filter(({ venue, loc }) => {
        if (province && loc.province !== province) return false
        if (ward && loc.ward !== ward) return false
        if (visibility === 'published' && venue.published === false)
          return false
        if (visibility === 'hidden' && venue.published !== false) return false
        if (staffing === 'no-owner') {
          const hasOwner = venue.managers?.some((m) => m.role === 'OWNER')
          if (hasOwner) return false
        }
        if (staffing === 'no-staff') {
          const hasStaff = venue.managers?.some((m) => m.role === 'STAFF')
          if (hasStaff) return false
        }
        if (!q) return true
        return (
          venue.name.toLowerCase().includes(q) ||
          venue.address.toLowerCase().includes(q) ||
          Boolean(
            venue.managers?.some(
              (m) =>
                m.name.toLowerCase().includes(q) ||
                m.email.toLowerCase().includes(q),
            ),
          )
        )
      })
      .map((item) => item.venue)
  }, [annotated, search, province, ward, visibility, staffing])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )
  const hasFilters = Boolean(
    search.trim() ||
      province ||
      ward ||
      visibility !== 'all' ||
      staffing !== 'all',
  )

  function clearFilters() {
    setSearch('')
    setProvince('')
    setWard('')
    setVisibility('all')
    setStaffing('all')
    setPage(1)
  }

  async function removeVenue(venue: VenueSummary) {
    if (
      !window.confirm(
        t(
          `Xóa vĩnh viễn cụm “${venue.name}”, các sân, bảng giá và phân công của cụm?`,
          `Permanently delete "${venue.name}", its courts, pricing rules, and assignments?`,
        ),
      )
    )
      return
    setRemoving(venue.id)
    setNotice('')
    try {
      await auth.post(`/management/venues/${venue.id}`, {}, 'DELETE')
      setNotice(
        t(`Đã xóa cụm “${venue.name}”.`, `Deleted venue "${venue.name}".`),
      )
      retry()
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : t('Chưa xóa được cụm sân.', 'Unable to delete venue.'),
      )
    } finally {
      setRemoving(null)
    }
  }

  return (
    <section className="container account-page">
      <p className="eyebrow">{t('KHU VỰC QUẢN LÝ', 'MANAGEMENT')}</p>
      <div className="management-header-row">
        <div>
          <h1>{t('Cụm sân được phân công', 'Managed Venues')}</h1>
          <p className="page-description">
            {user && roleLabel(user.role)} ·{' '}
            {isAdmin
              ? t(
                  'Bạn có quyền xem toàn bộ cụm sân.',
                  'You can oversee all venues across the platform.',
                )
              : t(
                  'Chỉ các cụm sân được quản trị viên phân công xuất hiện ở đây.',
                  'Only venues assigned to your account appear here.',
                )}
          </p>
        </div>
        <div className="management-header-actions">
          {isAdmin && (
            <Link
              className="button button-primary"
              to="/admin/owner-applications"
            >
              {t('Duyệt đăng ký chủ sân', 'Review Owner Applications')}
            </Link>
          )}
          {user?.role === 'OWNER' && (
            <Link className="button button-secondary" to="/owner-registration">
              {t('Đăng ký thêm cụm sân', 'Register Another Venue')}
            </Link>
          )}
        </div>
      </div>
      {notice && <p role="status">{notice}</p>}
      {resource.status === 'loading' && (
        <LoadingState
          message={t('Đang tải phạm vi quản lý…', 'Loading managed venues…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' &&
        (allItems.length ? (
          <>
            <div
              className="management-filters"
              role="region"
              aria-label={t('Bộ lọc cụm sân quản lý', 'Filter managed venues')}
            >
              <input
                type="search"
                className="management-search-input"
                value={search}
                maxLength={100}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder={t(
                  'Tìm tên cụm sân, địa chỉ, chủ sân, nhân viên…',
                  'Search venue, address, owner, or staff…',
                )}
                aria-label={t('Tìm cụm sân', 'Search venues')}
              />
              {provinceOptions.length > 0 && (
                <select
                  aria-label={t('Lọc theo tỉnh / thành phố', 'Filter by province / city')}
                  value={province}
                  onChange={(event) => {
                    setProvince(event.target.value)
                    setWard('')
                    setPage(1)
                  }}
                >
                  <option value="">
                    {t(
                      `Tất cả tỉnh / thành (${allItems.length})`,
                      `All provinces / cities (${allItems.length})`,
                    )}
                  </option>
                  {provinceOptions.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} ({item.count})
                    </option>
                  ))}
                </select>
              )}
              {wardOptions.length > 0 && (
                <select
                  aria-label={t('Lọc theo phường / xã', 'Filter by ward / commune')}
                  value={ward}
                  onChange={(event) => {
                    setWard(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">
                    {t('Tất cả phường / xã', 'All wards / communes')}
                  </option>
                  {wardOptions.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} ({item.count})
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label={t('Lọc trạng thái hiển thị', 'Filter visibility')}
                value={visibility}
                onChange={(event) => {
                  setVisibility(
                    event.target.value as 'all' | 'published' | 'hidden',
                  )
                  setPage(1)
                }}
              >
                <option value="all">
                  {t('Tất cả hiển thị', 'All visibility')}
                </option>
                <option value="published">
                  {t('Đang công khai', 'Published')}
                </option>
                <option value="hidden">
                  {t('Đang ẩn với khách', 'Hidden')}
                </option>
              </select>
              {isAdmin && (
                <select
                  aria-label={t('Lọc theo phân công', 'Filter by staffing')}
                  value={staffing}
                  onChange={(event) => {
                    setStaffing(
                      event.target.value as 'all' | 'no-owner' | 'no-staff',
                    )
                    setPage(1)
                  }}
                >
                  <option value="all">
                    {t('Tất cả phân công', 'All assignments')}
                  </option>
                  <option value="no-owner">
                    {t('Chưa có chủ sân', 'Missing owner')}
                  </option>
                  <option value="no-staff">
                    {t('Chưa có nhân viên', 'Missing staff')}
                  </option>
                </select>
              )}
              {hasFilters && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={clearFilters}
                >
                  × {t('Xóa lọc', 'Clear')}
                </button>
              )}
            </div>

            <p className="muted management-count" role="status">
              {filtered.length > 0
                ? t(
                    `Hiển thị ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} trên tổng ${filtered.length} cụm sân`,
                    `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length} venues`,
                  )
                : t(
                    'Không có cụm sân nào khớp bộ lọc.',
                    'No venues match the current filters.',
                  )}
            </p>

            {pageItems.length ? (
              <div className="management-grid">
                {pageItems.map((venue) => (
                  <article className="management-card" key={venue.id}>
                    <span className="sport-tag-static">
                      {t('Cầu lông', 'Badminton')}
                    </span>
                    <h2>{venue.name}</h2>
                    <p>{venue.address}</p>
                    <p>
                      {venue.published === false
                        ? t('Đang ẩn với khách', 'Hidden from players')
                        : t('Đang công khai', 'Published')}
                    </p>
                    <p>
                      {venue.courtCount} {t('sân', 'courts')} ·{' '}
                      {venue.activeCourtCount}{' '}
                      {t('sân đang hoạt động', 'active courts')}
                    </p>
                    {venue.managers && (
                      <div className="venue-managers-preview">
                        {(['OWNER', 'STAFF'] as const).map((roleKey) => {
                          const people = venue.managers!.filter(
                            (person) => person.role === roleKey,
                          )
                          const first = people[0]
                          const extra = people.length - 1
                          const tooltip = people
                            .map(
                              (person) =>
                                `${person.name} (${person.email})${person.blocked ? t(' · Đã khóa', ' · Locked') : ''}`,
                            )
                            .join('\n')
                          return (
                            <div
                              className="venue-managers-row"
                              key={roleKey}
                              title={tooltip || undefined}
                            >
                              <span
                                className={`role-chip role-${roleKey.toLowerCase()}`}
                              >
                                {roleKey === 'OWNER'
                                  ? t('Chủ sân', 'Owner')
                                  : t('Nhân viên', 'Staff')}
                              </span>
                              {first ? (
                                <span className="venue-managers-summary">
                                  <span className="venue-managers-names">
                                    {first.name}
                                  </span>
                                  {extra > 0 && (
                                    <span className="role-count-badge">
                                      +{extra}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="venue-managers-empty">
                                  {t('Chưa phân công', 'Unassigned')}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                    <div className="managed-booking-actions">
                      {(user?.role === 'OWNER' || isAdmin) && (
                        <Link
                          className="button button-secondary"
                          to={`/management/venues/${venue.id}/reports`}
                        >
                          {t('Báo cáo', 'Reports')}
                        </Link>
                      )}
                      <Link
                        className="button button-secondary"
                        to={`/management/venues/${venue.id}`}
                      >
                        {t('Xem cụm sân', 'View Venue')}
                      </Link>
                      {isAdmin && (
                        <button
                          type="button"
                          className="button button-secondary"
                          disabled={removing !== null}
                          onClick={() => void removeVenue(venue)}
                        >
                          {removing === venue.id
                            ? t('Đang xóa…', 'Deleting…')
                            : t('Xóa cụm sân', 'Delete')}
                        </button>
                      )}
                      {(user?.role === 'STAFF' || user?.role === 'OWNER') && (
                        <Link
                          className="button button-secondary"
                          to={`/management/venues/${venue.id}/messages`}
                        >
                          {t('Hộp thư cụm sân', 'Venue Inbox')}
                        </Link>
                      )}
                      {(user?.role === 'STAFF' || user?.role === 'OWNER') && (
                        <Link
                          className="button button-primary"
                          to={managementBookingsPath(venue.id)}
                        >
                          {t('Xem đơn đặt', 'Bookings')}
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="request-state">
                <h2>{t('Không tìm thấy cụm sân phù hợp', 'No matching venues')}</h2>
                <p>
                  {t(
                    'Thử thay đổi từ khóa hoặc xóa bộ lọc khu vực để xem lại toàn bộ danh sách.',
                    'Try another keyword or clear filters to see all venues.',
                  )}
                </p>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={clearFilters}
                >
                  {t('Xóa bộ lọc', 'Clear filters')}
                </button>
              </div>
            )}

            <PaginationBar
              page={currentPage}
              totalPages={totalPages}
              onChange={setPage}
              label={t('Phân trang cụm sân quản lý', 'Managed venues pagination')}
            />
          </>
        ) : (
          <div className="request-state">
            <h2>{t('Chưa được phân công cụm sân', 'No Assigned Venues')}</h2>
            <p>
              {t(
                'Liên hệ quản trị viên để được phân công đúng phạm vi.',
                'Contact an administrator to be assigned to a venue.',
              )}
            </p>
          </div>
        ))}
    </section>
  )
}
