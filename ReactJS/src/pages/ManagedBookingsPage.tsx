import { useCallback, useEffect, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import { ErrorState, LoadingState } from '../components/RequestState'
import {
  getManagedBookings,
  managementBookingsPath,
  paymentName,
} from '../features/bookings/management'
import {
  bookingDate,
  bookingStatusNames,
  cancellationStatusNames,
  bookingTime,
  money,
  type BookingStatus,
  type CancellationStatus,
} from '../features/bookings/types'
import { ApiError } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'

export function ManagedBookingsPage({ venueId }: { venueId: string }) {
  const userId = useAuth().session?.user?.id
  const { t, lang, bookingStatusLabel, cancellationStatusLabel } =
    usePreferences()
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const path = managementBookingsPath(venueId)
  const load = useCallback(
    (signal: AbortSignal) => getManagedBookings(venueId, search, signal),
    [venueId, search],
  )
  const { resource, retry } = useApiResource(
    `managed-bookings:${userId}:${path}${search}`,
    load,
  )
  const date = params.get('date') ?? ''
  const courtId = params.get('courtId') ?? ''
  const status = params.get('status') ?? ''
  const cancellation = params.get('cancellation') ?? ''
  const hasFilters = Boolean(date || courtId || status || cancellation)

  useEffect(() => {
    document.title = `${t('Quản lý đơn đặt', 'Manage Bookings')} | AdSpBooking`
  }, [t])

  function setPage(page: number) {
    const next = new URLSearchParams(params)
    if (page > 1) next.set('page', String(page))
    else next.delete('page')
    setParams(next)
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const key of ['date', 'courtId', 'status', 'cancellation']) {
      const value = data.get(key)
      if (typeof value === 'string' && value) next.set(key, value)
    }
    setParams(next)
  }

  return (
    <section className="container account-page managed-bookings">
      <Link className="back-link" to="/management">
        ← {t('Cụm sân được phân công', 'Assigned Venues')}
      </Link>
      <p className="eyebrow">{t('KHU VỰC QUẢN LÝ', 'MANAGEMENT AREA')}</p>
      <h1>{t('Đơn đặt sân', 'Court Bookings')}</h1>
      {resource.status === 'loading' && (
        <LoadingState message={t('Đang tải đơn đặt…', 'Loading bookings…')} />
      )}
      {resource.status === 'error' && (
        <>
          <ErrorState message={resource.error.message} retry={retry} />
          {resource.error instanceof ApiError &&
            resource.error.status === 400 &&
            search && (
              <Link to={path} className="button button-secondary">
                {t('Xóa bộ lọc', 'Clear filters')}
              </Link>
            )}
        </>
      )}
      {resource.status === 'success' &&
        (() => {
          const { venue, courts, items, page, total, totalPages } =
            resource.data
          return (
            <>
              <p className="page-description">
                {venue.name} · {total} {t('đơn đặt', 'bookings')} ·{' '}
                {t('Giờ Việt Nam', 'Vietnam Time')}
              </p>
              <form
                key={search}
                onSubmit={applyFilters}
                className="managed-booking-filters"
                aria-label={t('Bộ lọc đơn đặt', 'Booking filters')}
              >
                <div className="form-field">
                  <label htmlFor="managed-date">
                    {t('Ngày chơi', 'Play date')}
                  </label>
                  <input
                    id="managed-date"
                    name="date"
                    type="date"
                    defaultValue={date}
                    max="9999-12-31"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="managed-court">{t('Sân', 'Court')}</label>
                  <select
                    id="managed-court"
                    name="courtId"
                    defaultValue={courtId}
                  >
                    <option value="">{t('Tất cả sân', 'All courts')}</option>
                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="managed-status">
                    {t('Trạng thái đơn', 'Booking status')}
                  </label>
                  <select
                    id="managed-status"
                    name="status"
                    defaultValue={status}
                  >
                    <option value="">
                      {t('Tất cả trạng thái', 'All statuses')}
                    </option>
                    {Object.keys(bookingStatusNames).map((value) => (
                      <option key={value} value={value}>
                        {bookingStatusLabel(value as BookingStatus)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="managed-cancellation">
                    {t('Yêu cầu hủy', 'Cancellation')}
                  </label>
                  <select
                    id="managed-cancellation"
                    name="cancellation"
                    defaultValue={cancellation}
                  >
                    <option value="">{t('Tất cả đơn', 'All bookings')}</option>
                    {Object.keys(cancellationStatusNames).map((value) => (
                      <option key={value} value={value}>
                        {cancellationStatusLabel(value as CancellationStatus)}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="button button-primary">
                  {t('Lọc đơn', 'Filter')}
                </button>
                {hasFilters && (
                  <Link to={path} className="button button-secondary">
                    {t('Xóa bộ lọc', 'Clear filters')}
                  </Link>
                )}
              </form>
              {items.length ? (
                <div className="table-scroll">
                  <table
                    className="managed-booking-table"
                    aria-label={t('Danh sách đơn đặt', 'Bookings list')}
                  >
                    <thead>
                      <tr>
                        <th scope="col">{t('Mã đơn', 'Order ID')}</th>
                        <th scope="col">{t('Người liên hệ', 'Contact')}</th>
                        <th scope="col">{t('Sân', 'Court')}</th>
                        <th scope="col">{t('Ngày giờ chơi', 'Schedule')}</th>
                        <th scope="col">{t('Tổng tiền', 'Total')}</th>
                        <th scope="col">{t('Trạng thái đơn', 'Status')}</th>
                        <th scope="col">{t('Thanh toán', 'Payment')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((order) => (
                        <tr key={order.id}>
                          <th scope="row">
                            <Link
                              to={`${path}/${order.id}${search}`}
                              aria-label={`${t('Xem đơn', 'View booking')} #${order.id}`}
                            >
                              #{order.id}
                            </Link>
                          </th>
                          <td>
                            {order.contactName}
                            <small>
                              {order.isGuest
                                ? t('Không đăng nhập', 'Guest')
                                : t('Có tài khoản', 'Account')}
                            </small>
                          </td>
                          <td>
                            {order.courts.map((court) => court.name).join(', ')}
                          </td>
                          <td>
                            {order.firstSlot && (
                              <>
                                {bookingDate(order.firstSlot.startsAt)}
                                <small>
                                  {bookingTime(order.firstSlot.startsAt)} –{' '}
                                  {bookingTime(order.firstSlot.endsAt)}
                                  {order.slotCount > 1 &&
                                    ` · +${order.slotCount - 1} ${t('khung', 'slots')}`}
                                </small>
                              </>
                            )}
                          </td>
                          <td className="managed-booking-money">
                            {money(order.total)}
                          </td>
                          <td>
                            <span
                              className={`booking-status status-${order.status.toLowerCase()}`}
                            >
                              {bookingStatusLabel(order.status)}
                            </span>
                            {order.cancellationStatus && (
                              <small>
                                {cancellationStatusLabel(
                                  order.cancellationStatus,
                                )}
                              </small>
                            )}
                          </td>
                          <td
                            className={
                              order.paymentStatus === 'NEEDS_REVIEW'
                                ? 'managed-payment-review'
                                : undefined
                            }
                          >
                            {paymentName(order.paymentStatus, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="request-state">
                  <h2>
                    {total
                      ? t('Trang này không có đơn', 'No bookings on this page')
                      : hasFilters
                        ? t('Không có đơn phù hợp', 'No matching bookings')
                        : t(
                            'Cụm sân chưa có đơn đặt',
                            'This venue has no bookings yet',
                          )}
                  </h2>
                  {total > 0 && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => setPage(1)}
                    >
                      {t('Về trang đầu', 'Back to first page')}
                    </button>
                  )}
                </div>
              )}
              {items.length > 0 && totalPages > 1 && (
                <nav
                  className="pagination"
                  aria-label={t('Phân trang đơn đặt', 'Booking pagination')}
                >
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {t('Trang trước', 'Previous')}
                  </button>
                  <span>
                    {t('Trang', 'Page')} {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    {t('Trang sau', 'Next')}
                  </button>
                </nav>
              )}
            </>
          )
        })()}
    </section>
  )
}
