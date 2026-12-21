import { useCallback, useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import {
  ErrorState,
  LoadingState,
  PaginationBar,
} from '../components/RequestState'
import { useAuth } from '../features/auth/auth.context'
import { usePreferences } from '../lib/preferences.context'
import {
  money,
  type BookingStatus,
} from '../features/bookings/types'

type OrderKind = 'CASUAL' | 'RECURRING'
const orderKindNames: Record<OrderKind, [string, string]> = {
  CASUAL: ['Vãng lai', 'Casual'],
  RECURRING: ['Cố định', 'Recurring'],
}

type Totals = {
  receivedAmount: string
  reviewAmount: string
  orderCount: number
  bookedMinutes: number
}

type ReportOrder = {
  id: number
  type: OrderKind
  status: BookingStatus
  customerName: string
  customerPhone: string
  customerEmail: string | null
  totalAmount: string
  paidAmount: string | null
  paidAt: string | null
  paymentNeedsReview: boolean
  createdAt: string
  courts: string[]
  slotCount: number
  totalMinutes: number
  firstSlotStart: string | null
  firstSlotEnd: string | null
}

type Report = {
  venue: { id: number; name: string }
  summary: Totals
  statuses: Record<string, number>
  daily: (Totals & { date: string })[]
  orders: ReportOrder[]
}

const vnDateTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const vnDate = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const vnTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
})

function formatDay(date: Date) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function shiftDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00+07:00`)
  date.setTime(date.getTime() + days * 86400000)
  return formatDay(date)
}

function previousMonthRange(today: string) {
  const [year, month] = today.split('-').map(Number)
  const firstPrev = new Date(Date.UTC(year, month - 2, 1))
  const lastPrev = new Date(Date.UTC(year, month - 1, 0))
  return {
    from: firstPrev.toISOString().slice(0, 10),
    to: lastPrev.toISOString().slice(0, 10),
  }
}

export function VenueReportPage() {
  const auth = useAuth()
  const { t, lang, bookingStatusLabel } = usePreferences()
  const user = auth.session?.user
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const [today] = useState(() => formatDay(new Date()))
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [onlyActiveDays, setOnlyActiveDays] = useState(true)
  const [ordersPage, setOrdersPage] = useState(1)
  const [dailyPage, setDailyPage] = useState(1)
  const TABLE_PAGE_SIZE = 10

  const from = params.get('from') ?? today.slice(0, 7) + '-01',
    to = params.get('to') ?? today

  const load = useCallback(
    (signal: AbortSignal) =>
      requestJson<Report>(
        `/management/venues/${id}/reports?${new URLSearchParams({ from, to })}`,
        signal,
      ),
    [id, from, to],
  )
  const { resource, retry } = useApiResource(`report:${id}:${from}:${to}`, load)

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setParams({ from: String(data.get('from')), to: String(data.get('to')) })
  }

  function applyRange(nextFrom: string, nextTo: string) {
    setParams({ from: nextFrom, to: nextTo })
  }

  const orderCount =
    resource.status === 'success' ? (resource.data.orders ?? []).length : 0
  const filteredOrders = useMemo(() => {
    if (resource.status !== 'success') return []
    const list = resource.data.orders ?? []
    const q = search.trim().toLowerCase()
    return list.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false
      if (!q) return true
      return (
        String(order.id).includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        (order.customerEmail ?? '').toLowerCase().includes(q) ||
        order.courts.some((court) => court.toLowerCase().includes(q))
      )
    })
  }, [resource, statusFilter, search])

  const dailyRows = useMemo(() => {
    if (resource.status !== 'success') return []
    const rows = resource.data.daily
    if (!onlyActiveDays) return rows
    const active = rows.filter(
      (row) =>
        Number(row.receivedAmount) > 0 ||
        Number(row.reviewAmount) > 0 ||
        row.orderCount > 0 ||
        row.bookedMinutes > 0,
    )
    return active.length ? active : rows
  }, [resource, onlyActiveDays])

  const prevMonth = previousMonthRange(today)
  const canOpenOrderDetail = user?.role === 'OWNER' || user?.role === 'STAFF'
  const ordersTotalPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / TABLE_PAGE_SIZE),
  )
  const safeOrdersPage = Math.min(ordersPage, ordersTotalPages)
  const pagedOrders = filteredOrders.slice(
    (safeOrdersPage - 1) * TABLE_PAGE_SIZE,
    safeOrdersPage * TABLE_PAGE_SIZE,
  )
  const dailyTotalPages = Math.max(
    1,
    Math.ceil(dailyRows.length / TABLE_PAGE_SIZE),
  )
  const safeDailyPage = Math.min(dailyPage, dailyTotalPages)
  const pagedDailyRows = dailyRows.slice(
    (safeDailyPage - 1) * TABLE_PAGE_SIZE,
    safeDailyPage * TABLE_PAGE_SIZE,
  )

  return (
    <section className="container account-page">
      <Link className="back-link" to="/management">
        ← {t('Quản lý cụm sân', 'Managed Venues')}
      </Link>
      <h1>{t('Báo cáo cụm sân', 'Venue Reports')}</h1>

      <div
        className="report-presets"
        aria-label={t('Chọn nhanh khoảng thời gian', 'Quick date range')}
      >
        <button
          type="button"
          className={`report-preset ${from === today && to === today ? 'is-active' : ''}`}
          onClick={() => applyRange(today, today)}
        >
          {t('Hôm nay', 'Today')}
        </button>
        <button
          type="button"
          className={`report-preset ${from === shiftDays(today, -6) && to === today ? 'is-active' : ''}`}
          onClick={() => applyRange(shiftDays(today, -6), today)}
        >
          {t('7 ngày qua', 'Last 7 Days')}
        </button>
        <button
          type="button"
          className={`report-preset ${from === today.slice(0, 7) + '-01' && to === today ? 'is-active' : ''}`}
          onClick={() => applyRange(today.slice(0, 7) + '-01', today)}
        >
          {t('Tháng này', 'This Month')}
        </button>
        <button
          type="button"
          className={`report-preset ${from === prevMonth.from && to === prevMonth.to ? 'is-active' : ''}`}
          onClick={() => applyRange(prevMonth.from, prevMonth.to)}
        >
          {t('Tháng trước', 'Last Month')}
        </button>
      </div>

      <form
        key={`${from}:${to}`}
        className="managed-booking-filters"
        onSubmit={submit}
      >
        <div className="form-field">
          <label htmlFor="report-from">{t('Từ ngày', 'From')}</label>
          <input
            id="report-from"
            name="from"
            type="date"
            defaultValue={from}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="report-to">{t('Đến ngày', 'To')}</label>
          <input
            id="report-to"
            name="to"
            type="date"
            defaultValue={to}
            required
          />
        </div>
        <button type="submit" className="button button-primary">
          {t('Xem báo cáo', 'View Report')}
        </button>
      </form>
      <p className="page-description">
        {t(
          'Giờ Việt Nam. Tiền theo ngày thanh toán thành công (kể cả đơn sau đó bị hủy, chưa trừ hoàn tiền); số đơn theo ngày tạo; số giờ theo lịch chơi của các đơn đang xác nhận.',
          'Vietnam Time. Revenue is grouped by payment date (including later cancelled bookings, before refunds); order count by creation date; hours by confirmed play schedule.',
        )}
      </p>
      {resource.status === 'loading' && (
        <LoadingState
          message={t('Đang tải báo cáo…', 'Loading report…')}
        />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <div className="report-venue-header">
            <h2>{resource.data.venue.name}</h2>
            <Link
              className="button button-secondary"
              to={`/management/venues/${resource.data.venue.id}`}
            >
              {t('Xem cụm sân', 'View Venue')}
            </Link>
          </div>

          <div className="management-grid">
            <article className="management-card report-stat-card">
              <h3>{t('Tiền thanh toán thành công', 'Successful Payments')}</h3>
              <strong className="report-stat-value">
                {money(resource.data.summary.receivedAmount)}
              </strong>
              <p>
                {t('Trong đó cần đối chiếu:', 'Needs review:')}{' '}
                {money(resource.data.summary.reviewAmount)}
              </p>
            </article>
            <article className="management-card report-stat-card">
              <h3>{t('Số đơn được tạo', 'Bookings Created')}</h3>
              <strong className="report-stat-value">
                {resource.data.summary.orderCount}
              </strong>
              <p>
                {t('Đã xác nhận:', 'Confirmed:')}{' '}
                {resource.data.statuses.CONFIRMED ?? 0} {t('đơn', 'bookings')}
              </p>
            </article>
            <article className="management-card report-stat-card">
              <h3>{t('Giờ đặt đã xác nhận', 'Confirmed Booked Hours')}</h3>
              <strong className="report-stat-value">
                {(resource.data.summary.bookedMinutes / 60).toLocaleString(
                  lang === 'en' ? 'en-US' : 'vi-VN',
                )}{' '}
                {t('giờ', 'hrs')}
              </strong>
              <p>
                {t(
                  'Tính trên các lịch chơi đang hoạt động',
                  'Calculated from active confirmed schedules',
                )}
              </p>
            </article>
          </div>

          <div className="managed-booking-section">
            <div className="report-section-head">
              <h2>
                {t('Lịch sử chi tiết đơn đặt', 'Detailed Booking History')} (
                {filteredOrders.length})
              </h2>
              <input
                type="search"
                className="report-search-input"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setOrdersPage(1)
                }}
                placeholder={t(
                  'Tìm mã đơn, tên khách, SĐT, tên sân…',
                  'Search booking ID, customer, phone, court…',
                )}
                aria-label={t(
                  'Tìm đơn đặt trong báo cáo',
                  'Search bookings in report',
                )}
              />
            </div>

            <div
              className="report-status-chips"
              role="group"
              aria-label={t('Lọc theo trạng thái đơn', 'Filter by booking status')}
            >
              <button
                type="button"
                className={`report-chip ${statusFilter === 'ALL' ? 'is-active' : ''}`}
                onClick={() => {
                  setStatusFilter('ALL')
                  setOrdersPage(1)
                }}
              >
                {t('Tất cả', 'All')} <strong>{orderCount}</strong>
              </button>
              {Object.entries(resource.data.statuses).map(([status, count]) => (
                <button
                  key={status}
                  type="button"
                  className={`report-chip ${statusFilter === status ? 'is-active' : ''}`}
                  onClick={() => {
                    setStatusFilter(status)
                    setOrdersPage(1)
                  }}
                >
                  {bookingStatusLabel(status as BookingStatus) ?? status}{' '}
                  <strong>{count}</strong>
                </button>
              ))}
            </div>

            {filteredOrders.length ? (
              <>
              <div className="report-table-wrap">
                <table className="managed-booking-table">
                  <thead>
                    <tr>
                      <th>{t('Mã đơn', 'Order ID')}</th>
                      <th>{t('Ngày tạo', 'Created')}</th>
                      <th>{t('Khách hàng', 'Customer')}</th>
                      <th>{t('Sân & lịch chơi', 'Court & Schedule')}</th>
                      <th>{t('Tổng tiền', 'Total')}</th>
                      <th>{t('Thanh toán', 'Payment')}</th>
                      <th>{t('Trạng thái', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          {canOpenOrderDetail ? (
                            <Link
                              to={`/management/venues/${resource.data.venue.id}/bookings/${order.id}`}
                            >
                              #{order.id}
                            </Link>
                          ) : (
                            <strong>#{order.id}</strong>
                          )}
                          <small>
                            {orderKindNames[order.type]
                              ? t(
                                  orderKindNames[order.type][0],
                                  orderKindNames[order.type][1],
                                )
                              : order.type}
                          </small>
                        </td>
                        <td>{vnDateTime.format(new Date(order.createdAt))}</td>
                        <td>
                          <strong>{order.customerName}</strong>
                          <small>{order.customerPhone}</small>
                        </td>
                        <td>
                          <strong>{order.courts.join(', ') || '—'}</strong>
                          {order.firstSlotStart && order.firstSlotEnd && (
                            <small>
                              {vnDate.format(new Date(order.firstSlotStart))} ·{' '}
                              {vnTime.format(new Date(order.firstSlotStart))}–
                              {vnTime.format(new Date(order.firstSlotEnd))}
                              {order.slotCount > 1
                                ? ` (+${order.slotCount - 1} ${t('buổi', 'slots')})`
                                : ''}
                            </small>
                          )}
                        </td>
                        <td className="managed-booking-money">
                          <strong>{money(order.totalAmount)}</strong>
                          <small>
                            {(order.totalMinutes / 60).toLocaleString(
                              lang === 'en' ? 'en-US' : 'vi-VN',
                            )}{' '}
                            {t('giờ', 'hrs')}
                          </small>
                        </td>
                        <td className="managed-booking-money">
                          {order.paidAmount ? (
                            <>
                              <span>{money(order.paidAmount)}</span>
                              {order.paymentNeedsReview ? (
                                <small className="managed-payment-review">
                                  {t('Cần đối chiếu', 'Needs review')}
                                </small>
                              ) : (
                                <small>{t('Đã thanh toán', 'Paid')}</small>
                              )}
                            </>
                          ) : (
                            <small>{t('Chưa thanh toán', 'Unpaid')}</small>
                          )}
                        </td>
                        <td>
                          <span className={`status-pill status-${order.status.toLowerCase()}`}>
                            {bookingStatusLabel(order.status) ?? order.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={safeOrdersPage}
                totalPages={ordersTotalPages}
                onChange={setOrdersPage}
                label={t('Phân trang lịch sử đơn', 'Booking history pagination')}
              />
              </>
            ) : (
              <div className="request-state">
                <p>
                  {t(
                    'Không có đơn đặt nào khớp bộ lọc trong khoảng ngày này.',
                    'No bookings match the current filter in this date range.',
                  )}
                </p>
              </div>
            )}
          </div>

          <div className="managed-booking-section">
            <div className="report-section-head">
              <h2>{t('Chi tiết theo ngày', 'Daily Breakdown')}</h2>
              <label className="report-toggle-check">
                <input
                  type="checkbox"
                  checked={onlyActiveDays}
                  onChange={(event) => {
                    setOnlyActiveDays(event.target.checked)
                    setDailyPage(1)
                  }}
                />
                {t('Chỉ hiện ngày có phát sinh', 'Only show active days')}
              </label>
            </div>
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>{t('Ngày', 'Date')}</th>
                    <th>{t('Tiền thanh toán', 'Paid Amount')}</th>
                    <th>{t('Cần đối chiếu', 'Needs Review')}</th>
                    <th>{t('Số đơn tạo', 'Orders')}</th>
                    <th>{t('Giờ đã đặt', 'Booked Hours')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedDailyRows.map((row) => (
                    <tr key={row.date}>
                      <td>{row.date.split('-').reverse().join('/')}</td>
                      <td className="managed-booking-money">
                        {money(row.receivedAmount)}
                      </td>
                      <td className="managed-booking-money">
                        {money(row.reviewAmount)}
                      </td>
                      <td>{row.orderCount}</td>
                      <td>
                        {(row.bookedMinutes / 60).toLocaleString(
                          lang === 'en' ? 'en-US' : 'vi-VN',
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={safeDailyPage}
              totalPages={dailyTotalPages}
              onChange={setDailyPage}
              label={t('Phân trang chi tiết theo ngày', 'Daily breakdown pagination')}
            />
          </div>
        </>
      )}
    </section>
  )
}
