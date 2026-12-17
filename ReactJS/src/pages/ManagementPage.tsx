import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { managementBookingsPath } from '../features/bookings/management'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import type { VenueSummary } from '../features/venues/types'
import { usePreferences } from '../lib/preferences.context'

export function ManagementPage() {
  const auth = useAuth()
  const { t, roleLabel } = usePreferences()
  const user = auth.session?.user
  const [removing, setRemoving] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<{ items: VenueSummary[] }>('/management/venues', signal),
    [],
  )
  const { resource, retry } = useApiResource(`management:${user?.id}`, load)
  async function removeVenue(venue: VenueSummary) {
    if (!window.confirm(`Xóa vĩnh viễn cụm “${venue.name}”, các sân, bảng giá và phân công của cụm?`)) return
    setRemoving(venue.id)
    setNotice('')
    try {
      await auth.post(`/management/venues/${venue.id}`, {}, 'DELETE')
      setNotice(`Đã xóa cụm “${venue.name}”.`)
      retry()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Chưa xóa được cụm sân.')
    } finally {
      setRemoving(null)
    }
  }
  return (
    <section className="container account-page">
      <p className="eyebrow">{t('KHU VỰC QUẢN LÝ', 'MANAGEMENT')}</p>
      <h1>{t('Cụm sân được phân công', 'Managed Venues')}</h1>
      {user?.role === 'ADMIN' && (
        <Link className="button button-primary" to="/admin/owner-applications">
          {t('Duyệt đăng ký chủ sân', 'Review Owner Applications')}
        </Link>
      )}
      {user?.role === 'OWNER' && (
        <Link className="button button-secondary" to="/owner-registration">
          {t('Đăng ký thêm cụm sân', 'Register Another Venue')}
        </Link>
      )}
      <p className="page-description">
        {user && roleLabel(user.role)} ·{' '}
        {user?.role === 'ADMIN'
          ? t(
              'Bạn có quyền xem toàn bộ cụm sân.',
              'You can oversee all venues across the platform.',
            )
          : t(
              'Chỉ các cụm sân được quản trị viên phân công xuất hiện ở đây.',
              'Only venues assigned to your account appear here.',
            )}
      </p>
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
        (resource.data.items.length ? (
          <div className="management-grid">
            {resource.data.items.map((venue) => (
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
                          <span className={`role-chip role-${roleKey.toLowerCase()}`}>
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
                  {(user?.role === 'OWNER' || user?.role === 'ADMIN') && (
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
                  {user?.role === 'ADMIN' && (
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
