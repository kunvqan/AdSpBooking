import { usePreferences } from '../../lib/preferences.context'
import { bookingDate, bookingTime, rescheduleSlotText } from './types'
import type { RescheduleRecord } from './types'

export function RescheduleHistory({
  records,
}: {
  records: RescheduleRecord[]
}) {
  const { t, lang } = usePreferences()
  if (!records.length) return null
  return (
    <section className="management-card booking-cancellation">
      <h2>{t('Lịch sử đổi lịch / đổi sân', 'Reschedule History')}</h2>
      {records.map((record) => (
        <div key={record.id}>
          <strong>
            {bookingDate(record.changedAt)} · {bookingTime(record.changedAt)}
          </strong>
          <p>
            {t('Lịch cũ:', 'Previous:')}{' '}
            {rescheduleSlotText(record.previous, lang)}
          </p>
          <p>
            {t('Lịch mới:', 'New:')} {rescheduleSlotText(record.next, lang)}
          </p>
        </div>
      ))}
    </section>
  )
}
