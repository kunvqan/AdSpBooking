import { useCallback, useEffect, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useAuth } from '../features/auth/auth.context'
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
} from '../features/bookings/types'
import { ApiError } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'

export function ManagedBookingsPage({ venueId }: { venueId: string }) {
  const userId = useAuth().session?.user?.id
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
    document.title = 'Quản lý đơn đặt | AdSpBooking'
  }, [])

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
        ← Cụm sân được phân công
      </Link>
      <p className="eyebrow">KHU VỰC QUẢN LÝ</p>
      <h1>Đơn đặt sân</h1>
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải đơn đặt…" />
      )}
      {resource.status === 'error' && (
        <>
          <ErrorState message={resource.error.message} retry={retry} />
          {resource.error instanceof ApiError &&
            resource.error.status === 400 &&
            search && (
              <Link to={path} className="button button-secondary">
                Xóa bộ lọc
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
                {venue.name} · {total} đơn đặt · Giờ Việt Nam
              </p>
              <form
                key={search}
                onSubmit={applyFilters}
                className="managed-booking-filters"
                aria-label="Bộ lọc đơn đặt"
              >
                <div className="form-field">
                  <label htmlFor="managed-date">Ngày chơi</label>
                  <input
                    id="managed-date"
                    name="date"
                    type="date"
                    defaultValue={date}
                    max="9999-12-31"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="managed-court">Sân</label>
                  <select
                    id="managed-court"
                    name="courtId"
                    defaultValue={courtId}
                  >
                    <option value="">Tất cả sân</option>
                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="managed-status">Trạng thái đơn</label>
                  <select
                    id="managed-status"
                    name="status"
                    defaultValue={status}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {Object.entries(bookingStatusNames).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="managed-cancellation">Yêu cầu hủy</label>
                  <select
                    id="managed-cancellation"
                    name="cancellation"
                    defaultValue={cancellation}
                  >
                    <option value="">Tất cả đơn</option>
                    {Object.entries(cancellationStatusNames).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <button type="submit" className="button button-primary">
                  Lọc đơn
                </button>
                {hasFilters && (
                  <Link to={path} className="button button-secondary">
                    Xóa bộ lọc
                  </Link>
                )}
              </form>
              {items.length ? (
                <div className="table-scroll">
                  <table
                    className="managed-booking-table"
                    aria-label="Danh sách đơn đặt"
                  >
                    <thead>
                      <tr>
                        <th scope="col">Mã đơn</th>
                        <th scope="col">Người liên hệ</th>
                        <th scope="col">Sân</th>
                        <th scope="col">Ngày giờ chơi</th>
                        <th scope="col">Tổng tiền</th>
                        <th scope="col">Trạng thái đơn</th>
                        <th scope="col">Thanh toán</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((order) => (
                        <tr key={order.id}>
                          <th scope="row">
                            <Link
                              to={`${path}/${order.id}${search}`}
                              aria-label={`Xem đơn #${order.id}`}
                            >
                              #{order.id}
                            </Link>
                          </th>
                          <td>
                            {order.contactName}
                            <small>
                              {order.isGuest ? 'Không đăng nhập' : 'Có tài khoản'}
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
                                    ` · +${order.slotCount - 1} khung`}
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
                              {bookingStatusNames[order.status]}
                            </span>
                            {order.cancellationStatus && (
                              <small>
                                {
                                  cancellationStatusNames[
                                    order.cancellationStatus
                                  ]
                                }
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
                            {paymentName(order.paymentStatus)}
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
                      ? 'Trang này không có đơn'
                      : hasFilters
                        ? 'Không có đơn phù hợp'
                        : 'Cụm sân chưa có đơn đặt'}
                  </h2>
                  {total > 0 && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => setPage(1)}
                    >
                      Về trang đầu
                    </button>
                  )}
                </div>
              )}
              {items.length > 0 && totalPages > 1 && (
                <nav className="pagination" aria-label="Phân trang đơn đặt">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Trang trước
                  </button>
                  <span>
                    Trang {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Trang sau
                  </button>
                </nav>
              )}
            </>
          )
        })()}
    </section>
  )
}
