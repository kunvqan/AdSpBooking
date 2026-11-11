import { useCallback } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { roleNames } from '../features/auth/types'
import { managementBookingsPath } from '../features/bookings/management'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import type { VenueSummary } from '../features/venues/types'

export function ManagementPage() {
  const user = useAuth().session?.user
  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<{ items: VenueSummary[] }>('/management/venues', signal),
    [],
  )
  const { resource, retry } = useApiResource(`management:${user?.id}`, load)
  return (
    <section className="container account-page">
      <p className="eyebrow">KHU VỰC QUẢN LÝ</p>
      <h1>Cụm sân được phân công</h1>
      <p className="page-description">
        {user && roleNames[user.role]} ·{' '}
        {user?.role === 'ADMIN'
          ? 'Bạn có quyền xem toàn bộ cụm sân.'
          : 'Chỉ các cụm sân được quản trị viên phân công xuất hiện ở đây.'}
      </p>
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
                  {venue.courtCount} sân · {venue.activeCourtCount} sân đang
                  hoạt động
                </p>
                <div className="managed-booking-actions">
                  <Link
                    className="button button-secondary"
                    to={`/management/venues/${venue.id}`}
                  >
                    Xem cụm sân
                  </Link>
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
