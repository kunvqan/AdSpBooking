import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { roleNames } from '../features/auth/types'
import { managementBookingsPath } from '../features/bookings/management'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import type { VenueSummary } from '../features/venues/types'

export function ManagementPage() {
  const auth = useAuth()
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
      <p className="eyebrow">KHU VỰC QUẢN LÝ</p>
      <h1>Cụm sân được phân công</h1>
      {user?.role === 'ADMIN' && (
        <Link className="button button-primary" to="/admin/owner-applications">
          Duyệt đăng ký chủ sân
        </Link>
      )}
      {user?.role === 'OWNER' && (
        <Link className="button button-secondary" to="/owner-registration">
          Đăng ký thêm cụm sân
        </Link>
      )}
      <p className="page-description">
        {user && roleNames[user.role]} ·{' '}
        {user?.role === 'ADMIN'
          ? 'Bạn có quyền xem toàn bộ cụm sân.'
          : 'Chỉ các cụm sân được quản trị viên phân công xuất hiện ở đây.'}
      </p>
      {notice && <p role="status">{notice}</p>}
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải phạm vi quản lý…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' &&
        (resource.data.items.length ? (
          <div className="management-grid">
            {resource.data.items.map((venue) => (
              <article className="management-card" key={venue.id}>
                <span className="sport-tag-static">Cầu lông</span>
                <h2>{venue.name}</h2>
                <p>{venue.address}</p>
                <p>
                  {venue.published === false
                    ? 'Đang ẩn với khách'
                    : 'Đang công khai'}
                </p>
                <p>
                  {venue.courtCount} sân · {venue.activeCourtCount} sân đang
                  hoạt động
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
                            `${person.name} (${person.email})${person.blocked ? ' · Đã khóa' : ''}`,
                        )
                        .join('\n')
                      return (
                        <div
                          className="venue-managers-row"
                          key={roleKey}
                          title={tooltip || undefined}
                        >
                          <span className={`role-chip role-${roleKey.toLowerCase()}`}>
                            {roleKey === 'OWNER' ? 'Chủ sân' : 'Nhân viên'}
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
                              Chưa phân công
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
                      Báo cáo
                    </Link>
                  )}
                  <Link
                    className="button button-secondary"
                    to={`/management/venues/${venue.id}`}
                  >
                    Xem cụm sân
                  </Link>
                  {user?.role === 'ADMIN' && (
                    <button type="button" className="button button-secondary"
                      disabled={removing !== null} onClick={() => void removeVenue(venue)}>
                      {removing === venue.id ? 'Đang xóa…' : 'Xóa cụm sân'}
                    </button>
                  )}
                  {(user?.role === 'STAFF' || user?.role === 'OWNER') && (
                    <Link className="button button-secondary" to={`/management/venues/${venue.id}/messages`}>Hộp thư cụm sân</Link>
                  )}
                  {(user?.role === 'STAFF' || user?.role === 'OWNER') && (
                    <Link
                      className="button button-primary"
                      to={managementBookingsPath(venue.id)}
                    >
                      Xem đơn đặt
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="request-state">
            <h2>Chưa được phân công cụm sân</h2>
            <p>Liên hệ quản trị viên để được phân công đúng phạm vi.</p>
          </div>
        ))}
    </section>
  )
}
