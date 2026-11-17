import { useCallback, useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { requestJson } from '../lib/api'
import { useApiResource } from '../lib/useApiResource'
import { ErrorState, LoadingState } from '../components/RequestState'
import { money, bookingStatusNames } from '../features/bookings/types'

type Totals = {
  receivedAmount: string
  reviewAmount: string
  orderCount: number
  bookedMinutes: number
}
type Report = {
  venue: { id: number; name: string }
  summary: Totals
  statuses: Record<string, number>
  daily: (Totals & { date: string })[]
}

export function VenueReportPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const [today] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()),
  )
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
  return (
    <section className="container account-page">
      <Link className="back-link" to="/management">
        ← Quản lý cụm sân
      </Link>
      <h1>Báo cáo cụm sân</h1>
      <form
        key={`${from}:${to}`}
        className="managed-booking-filters"
        onSubmit={submit}
      >
        <div className="form-field">
          <label htmlFor="report-from">Từ ngày</label>
          <input
            id="report-from"
            name="from"
            type="date"
            defaultValue={from}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="report-to">Đến ngày</label>
          <input
            id="report-to"
            name="to"
            type="date"
            defaultValue={to}
            required
          />
        </div>
        <button className="button button-primary">Xem báo cáo</button>
      </form>
      <p className="page-description">
        Giờ Việt Nam. Tiền theo ngày thanh toán thành công (kể cả đơn sau đó bị
        hủy, chưa trừ hoàn tiền); số đơn theo ngày tạo; số giờ theo lịch chơi
        của các đơn đang xác nhận. Chưa tính tỷ lệ lấp đầy.
      </p>
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải báo cáo…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {resource.status === 'success' && (
        <>
          <h2>{resource.data.venue.name}</h2>
          <div className="management-grid">
            <article className="management-card">
              <h3>Tiền thanh toán thành công</h3>
              <strong>{money(resource.data.summary.receivedAmount)}</strong>
              <p>
                Trong đó cần đối chiếu:{' '}
                {money(resource.data.summary.reviewAmount)}
              </p>
            </article>
            <article className="management-card">
              <h3>Số đơn được tạo</h3>
              <strong>{resource.data.summary.orderCount}</strong>
            </article>
            <article className="management-card">
              <h3>Giờ đặt đã xác nhận</h3>
              <strong>
                {(resource.data.summary.bookedMinutes / 60).toLocaleString(
                  'vi-VN',
                )}{' '}
                giờ
              </strong>
            </article>
          </div>
          <h2>Trạng thái các đơn được tạo</h2>
          <div className="managed-booking-actions">
            {Object.entries(resource.data.statuses).map(([status, count]) => (
              <span key={status}>
                {bookingStatusNames[
                  status as keyof typeof bookingStatusNames
                ] ?? status}
                : <strong>{count}</strong>
              </span>
            ))}
          </div>
          <h2>Chi tiết theo ngày</h2>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Tiền thanh toán</th>
                  <th>Cần đối chiếu</th>
                  <th>Số đơn tạo</th>
                  <th>Giờ đã đặt</th>
                </tr>
              </thead>
              <tbody>
                {resource.data.daily.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date.split('-').reverse().join('/')}</td>
                    <td>{money(row.receivedAmount)}</td>
                    <td>{money(row.reviewAmount)}</td>
                    <td>{row.orderCount}</td>
                    <td>{(row.bookedMinutes / 60).toLocaleString('vi-VN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
