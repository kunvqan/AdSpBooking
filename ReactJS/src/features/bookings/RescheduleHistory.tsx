import { bookingDate, bookingTime, rescheduleSlotText } from './types'
import type { RescheduleRecord } from './types'

export function RescheduleHistory({
  records,
}: {
  records: RescheduleRecord[]
}) {
  if (!records.length) return null
  return (
    <section className="management-card booking-cancellation">
      <h2>Lịch sử đổi lịch / đổi sân</h2>
      {records.map((record) => (
        <div key={record.id}>
          <strong>
            {bookingDate(record.changedAt)} · {bookingTime(record.changedAt)}
          </strong>
          <p>Lịch cũ: {rescheduleSlotText(record.previous)}</p>
          <p>Lịch mới: {rescheduleSlotText(record.next)}</p>
        </div>
      ))}
    </section>
  )
}
