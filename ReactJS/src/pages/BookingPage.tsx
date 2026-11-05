import { useCallback, useEffect } from 'react'
import { Link } from 'react-router'
import { getVenue } from '../features/venues/api'
import { VisualBooking } from '../features/bookings/VisualBooking'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import { NotFoundPage } from './NotFoundPage'
import { ApiError } from '../lib/api'

export function BookingPage({ id }: { id: number }) {
  const load = useCallback((signal: AbortSignal) => getVenue(id, signal), [id])
  const { resource, retry } = useApiResource(`booking-venue:${id}`, load)
  useEffect(() => {
    document.title = 'Đặt lịch theo sân | AdSpBooking'
  }, [])
  if (resource.status === 'loading')
    return <LoadingState message="Đang tải cụm sân…" />
  if (resource.status === 'error')
    return resource.error instanceof ApiError &&
      resource.error.status === 404 ? (
      <NotFoundPage />
    ) : (
      <div className="container">
        <Link to="/venues">← Danh sách cụm sân</Link>
        <ErrorState message={resource.error.message} retry={retry} />
      </div>
    )
  return <VisualBooking venue={resource.data} />
}
