import { useCallback, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { venueReturnTo } from '../maps/map-state'
import { useAuth } from '../auth/auth.context'
import { usePreferences } from '../../lib/preferences.context'
import type { VenueDetail } from '../venues/types'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { getVenueAvailability } from './api'
import { usePollingResource, useVenueUpdates } from './usePollingResource'
import { BookingCheckout } from './BookingCheckout'
import { money, weekdayNames, weekdayNamesEn, weekOrder } from './types'
import type { BookingQuote, SelectedSlot } from './types'

type CartSlot = SelectedSlot & {
  to: string
  courtName: string
  amount: string
}
const slotKey = (slot: SelectedSlot) =>
  `${slot.courtId}:${slot.date}:${slot.from}`
const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
const calendarToday = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
const validDate = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) &&
  new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date
const weekdayShort = (date: string, lang: 'vi' | 'en') =>
  (lang === 'en'
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'])[
    new Date(date + 'T00:00:00Z').getUTCDay()
  ]
const isWeekend = (date: string) => {
  const day = new Date(date + 'T00:00:00Z').getUTCDay()
  return day === 0 || day === 6
}
const hourLabels = Array.from(
  { length: 34 },
  (_, index) =>
    `${String(6 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
)

export function VisualBooking({ venue }: { venue: VenueDetail }) {
  const location = useLocation()
  const returnTo = venueReturnTo(location.state?.from)
  const auth = useAuth(),
    { t, lang, slotStateLabel, durationLabel } = usePreferences(),
    [params, setParams] = useSearchParams()
  const [today] = useState(calendarToday)
  const rawDate = params.get('date') ?? today,
    date = validDate(rawDate) ? rawDate : today
  const [anchor, setAnchor] = useState(date < today ? today : date)
  const [cart, setCart] = useState<CartSlot[]>([]),
    [expanded, setExpanded] = useState(false),
    [zoom, setZoom] = useState(50)
  const [recurring, setRecurring] = useState(false),
    [recurringSlot, setRecurringSlot] = useState<CartSlot | null>(null),
    [recurringTo, setRecurringTo] = useState(''),
    [recurringDays, setRecurringDays] = useState('30')
  const [extraWeekdays, setExtraWeekdays] = useState<number[] | null>(null)
  const firstWeekday = new Date(date + 'T00:00:00Z').getUTCDay()
  const weekdays = extraWeekdays === null ? undefined : weekOrder.filter(
    (day) => day === firstWeekday || extraWeekdays.includes(day),
  )
  const [quote, setQuote] = useState<BookingQuote | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) => getVenueAvailability(venue.id, date, signal),
    [venue.id, date],
  )
  const resource = usePollingResource(
    `venue-availability:${venue.id}:${date}`,
    load,
  )
  const data = resource.data
  useVenueUpdates(venue.id, resource.retry)
  const dayCount = Number(recurringDays)
  const validDayCount =
    Number.isInteger(dayCount) && dayCount >= 30 && dayCount <= 90
  const sessions = validDayCount && weekdays
    ? Math.floor(dayCount / 7) * weekdays.length +
      weekdays.filter((day) => (day - firstWeekday + 7) % 7 < dayCount % 7).length
    : dayCount
  const recurringEndOptions: string[] = []
  if (recurringSlot) {
    const slots =
      data?.courts.find((court) => court.id === recurringSlot.courtId)?.slots ??
      []
    for (const slot of slots) {
      if (slot.from < recurringSlot.from) continue
      if (slot.state !== 'AVAILABLE') break
      recurringEndOptions.push(slot.to)
    }
  }
  const activeCart = recurring ? [] : cart
  const selected = new Set(activeCart.map(slotKey))
  const days = Array.from({ length: 21 }, (_, index) => addDays(anchor, index))
  const sorted = [...cart].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.courtId - b.courtId ||
      a.from.localeCompare(b.from),
  )
  const total = (
    cart.reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) /
    100
  ).toFixed(2)
  const available = Boolean(
    data &&
    !resource.error &&
    (recurring
      ? recurringSlot?.date === date &&
        recurringEndOptions.includes(recurringTo)
      : cart.every(
          (item) =>
            item.date !== date ||
            data.courts
              .find((court) => court.id === item.courtId)
              ?.slots.find((slot) => slot.from === item.from)?.state ===
              'AVAILABLE',
        )),
  )
  function toggle(item: CartSlot) {
    setCart((old) =>
      old.some((slot) => slotKey(slot) === slotKey(item))
        ? old.filter((slot) => slotKey(slot) !== slotKey(item))
        : old.length < 200
          ? [...old, item]
          : old,
    )
    setError('')
    setQuote(null)
  }
  async function next() {
    setBusy(true)
    setError('')
    try {
      const result = await auth.post<BookingQuote>(
        '/bookings/quote',
        recurringSlot && recurring
          ? {
              courtId: recurringSlot.courtId,
              date,
              from: recurringSlot.from,
              to: recurringTo,
              recurringDays: dayCount,
              weekdays,
            }
          : {
              slots: sorted.map(({ courtId, date: slotDate, from }) => ({
                courtId,
                date: slotDate,
                from,
              })),
            },
      )
      setQuote(result)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Chưa thể xem tiền.', 'Could not calculate quote.'),
      )
      resource.retry()
    } finally {
      setBusy(false)
    }
  }
  const activeWeekdayNames = lang === 'en' ? weekdayNamesEn : weekdayNames
  return (
    <div
      className="visual-booking"
      style={{ '--slot-width': `${zoom}px` } as CSSProperties}
    >
      <header className="visual-booking-header">
        <Link
          to={`/venues/${venue.id}`}
          state={{ from: returnTo }}
          className="visual-back"
          aria-label={t('Quay lại thông tin cụm sân', 'Back to venue details')}
        >
          ‹
        </Link>
        <div>
          <h1>{t('ĐẶT LỊCH THEO SÂN', 'COURT BOOKING')}</h1>
          <p>{venue.name}</p>
        </div>
        <button
          type="button"
          className="visual-refresh"
          onClick={resource.retry}
        >
          {t('Cập nhật lịch', 'Refresh schedule')}
        </button>
      </header>
      <div className="visual-calendar">
        <div className="visual-month-row">
          <label className="visual-month-label">
            {lang === 'en'
              ? `${new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${anchor.slice(0, 7)}-01T00:00:00Z`))}`
              : `Tháng ${Number(anchor.slice(5, 7))}, ${anchor.slice(0, 4)}`}{' '}
            <span aria-hidden="true">⌄</span>
            <input
              aria-label={t('Tháng xem lịch', 'Calendar month')}
              type="month"
              disabled={busy}
              value={anchor.slice(0, 7)}
              min={today.slice(0, 7)}
              onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) {
                  const first = `${event.target.value}-01`
                  setAnchor(first < today ? today : first)
                }
              }}
            />
          </label>
          <div className="date-navigation">
            <button
              type="button"
              aria-label={t('Các ngày trước', 'Previous days')}
              disabled={busy || anchor <= today}
              onClick={() => {
                const previous = addDays(anchor, -14)
                setAnchor(previous < today ? today : previous)
              }}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label={t('Các ngày tiếp theo', 'Next days')}
              disabled={busy}
              onClick={() => setAnchor(addDays(anchor, 14))}
            >
              ›
            </button>
          </div>
        </div>
        <div className="visual-date-rail">
          {days.map((day) => (
            <button
              type="button"
              key={day}
              className={`${day === date ? 'date-selected' : ''} ${isWeekend(day) ? 'date-weekend' : ''}`}
              aria-pressed={day === date}
              disabled={busy || day < today}
              onClick={() => {
                setParams({ date: day })
                if (day !== date) setRecurringSlot(null)
                setError('')
              }}
            >
              <span>{day === today ? t('Hôm nay', 'Today') : weekdayShort(day, lang)}</span>
              <strong>
                {day.slice(8)}/{day.slice(5, 7)}
              </strong>
            </button>
          ))}
        </div>
      </div>
      <div className="visual-legend">
        <span className="visual-legend-empty">{t('Trống', 'Available')}</span>
        <span className="visual-legend-held">{t('Đang giữ chỗ', 'On hold')}</span>
        <span className="visual-legend-booked">{t('Đã đặt', 'Booked')}</span>
        <span className="visual-legend-locked">
          {t('Khóa / không phục vụ', 'Locked / unavailable')}
        </span>
        <span className="visual-legend-selected">{t('Đang chọn', 'Selected')}</span>
        <Link to={`/venues/${venue.id}`} state={{ from: returnTo }}>
          {t('Xem sân & bảng giá', 'View courts & pricing')}
        </Link>
      </div>
      <div
        className="visual-booking-mode"
        role="group"
        aria-label={t('Hình thức đặt sân', 'Booking type')}
      >
        {[false, true].map((fixed) => (
          <button
            key={String(fixed)}
            type="button"
            className="button button-secondary"
            aria-pressed={recurring === fixed}
            disabled={busy}
            onClick={() => {
              setRecurring(fixed)
              setError('')
              setQuote(null)
            }}
          >
            {fixed
              ? t('Đặt lịch cố định', 'Recurring Booking')
              : t('Đặt vãng lai', 'Casual Booking')}
          </button>
        ))}
      </div>
      <p className="visual-instruction">
        {recurring
          ? t(
              'Chọn ô giờ trống cho buổi đầu tiên, sau đó chọn các thứ muốn chơi. Các buổi dùng cùng sân, cùng khung giờ và được giảm 10%.',
              'Select an available slot for the first session, then choose your recurring weekdays. All sessions use the same court and time with a 10% discount.',
            )
          : t(
              'Chọn ô trống để thêm vào giỏ, nhấn lại để bỏ chọn. Mỗi ô 30 phút · Giờ Việt Nam. Chỉ giữ chỗ sau khi bạn xác nhận đơn.',
              'Click available slots to add to your cart, click again to remove. Each slot is 30 min · Vietnam Time. Slots are held only after checkout.',
            )}
      </p>
      {!data && !resource.error && (
        <LoadingState message={t('Đang tải lịch sân…', 'Loading court schedule…')} />
      )}
      {resource.error && (
        <ErrorState message={resource.error.message} retry={resource.retry} />
      )}
      {data && (
        <div
          className="visual-timeline-scroll"
          role="region"
          aria-label={t('Lịch trống theo sân', 'Court availability grid')}
          tabIndex={0}
        >
          <table className="visual-timeline">
            <colgroup>
              <col className="timeline-court-col" />
              {hourLabels.map((hour) => (
                <col key={hour} className="timeline-slot-col" />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="timeline-court-heading">
                  {t('Sân', 'Court')} / {date.slice(8)}/{date.slice(5, 7)}
                </th>
                {hourLabels.map((hour) => (
                  <th key={hour} scope="col">
                    <span>{hour}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.courts.length ? (
                data.courts.map((court) => (
                  <tr key={court.id}>
                    <th scope="row" className="timeline-court-name">
                      <span>{t('Cầu lông', 'Badminton')}</span>
                      {court.name}
                    </th>
                    {court.slots.map((slot) => {
                      const item = {
                          courtId: court.id,
                          courtName: court.name,
                          date,
                          from: slot.from,
                          to: slot.to,
                          amount: slot.amount ?? '0.00',
                        },
                        isSelected = recurring
                          ? recurringSlot?.courtId === item.courtId &&
                            recurringSlot.date === date &&
                            item.from >= recurringSlot.from &&
                            item.from < recurringTo
                          : selected.has(slotKey(item))
                      const stateText = isSelected
                        ? t('Đang chọn', 'Selected')
                        : slotStateLabel(slot.state)
                      return (
                        <td key={slot.from}>
                          <button
                            type="button"
                            className={`timeline-cell cell-${slot.state.toLowerCase()} ${isSelected ? 'cell-selected' : ''}`}
                            disabled={
                              busy ||
                              (!isSelected &&
                                (slot.state !== 'AVAILABLE' ||
                                  (!recurring && cart.length >= 200))) ||
                              Boolean(resource.error)
                            }
                            aria-pressed={isSelected}
                            aria-label={`${court.name}, ${date}, ${slot.from}–${slot.to}, ${stateText}`}
                            title={`${court.name} · ${slot.from}–${slot.to} · ${stateText}${slot.amount !== null ? ` · ${money(slot.amount)}` : ''}`}
                            onClick={() => {
                              if (!recurring) return toggle(item)
                              setRecurringSlot(item)
                              setRecurringTo(item.to)
                              setError('')
                              setQuote(null)
                            }}
                          >
                            {isSelected ? '✓' : ''}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={35} className="timeline-empty">
                    {t(
                      'Cụm sân chưa có sân để đặt lịch.',
                      'This venue has no courts available for booking yet.',
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <div className="visual-zoom">
        <label htmlFor="timeline-zoom">
          {t('Độ rộng ô giờ', 'Time slot width')}
        </label>
        <input
          id="timeline-zoom"
          type="range"
          min={36}
          max={84}
          step={2}
          value={zoom}
          onChange={(event) => setZoom(Number(event.target.value))}
        />
      </div>
      <section
        className="visual-cart"
        aria-label={t('Giỏ đặt sân', 'Booking cart')}
      >
        {recurring ? (
          <div className="visual-recurring-fields">
            <label>
              {t('Thời hạn lịch (ngày)', 'Schedule duration (days)')}
              <input
                type="number"
                min={30}
                max={90}
                step={1}
                value={recurringDays}
                disabled={busy}
                onChange={(event) => {
                  setRecurringDays(event.target.value)
                  setError('')
                }}
              />
            </label>
            <label>
              {t('Lặp lại', 'Repeat')}
              <select
                value={weekdays ? 'weekly' : 'daily'}
                disabled={busy}
                onChange={(event) => {
                  setExtraWeekdays(event.target.value === 'weekly' ? [] : null)
                  setError('')
                }}
              >
                <option value="daily">{t('Hằng ngày', 'Daily')}</option>
                <option value="weekly">
                  {t('Chọn thứ trong tuần', 'Select weekdays')}
                </option>
              </select>
            </label>
            {weekdays && (
              <fieldset className="recurring-weekdays">
                <legend>
                  {t(
                    'Thứ muốn chơi (gồm thứ của buổi đầu)',
                    'Days of week (includes first session day)',
                  )}
                </legend>
                {weekOrder.map((day) => (
                  <label key={day}>
                    <input
                      type="checkbox"
                      checked={weekdays.includes(day)}
                      disabled={busy || day === firstWeekday}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setExtraWeekdays((old) => checked ? [...(old ?? []), day] : old?.filter((item) => item !== day) ?? [])
                        setError('')
                      }}
                    />
                    {activeWeekdayNames[day]}
                  </label>
                ))}
              </fieldset>
            )}
            {recurringSlot && (
              <label>
                {t('Giờ kết thúc mỗi buổi', 'End time per session')}
                <select
                  value={recurringTo}
                  disabled={busy || !recurringEndOptions.length}
                  onChange={(event) => {
                    setRecurringTo(event.target.value)
                    setError('')
                  }}
                >
                  {recurringEndOptions.map((end) => (
                    <option key={end}>{end}</option>
                  ))}
                </select>
              </label>
            )}
            <p>
              {!validDayCount
                ? t('Chọn từ 30 đến 90 ngày.', 'Choose between 30 and 90 days.')
                : recurringSlot?.date === date
                  ? `${recurringSlot.courtName} · ${sessions} ${t('buổi', 'sessions')} · ${recurringSlot.from}–${recurringTo} · ${date.split('-').reverse().join('/')} ${t('đến', 'to')} ${addDays(
                      date,
                      dayCount - 1,
                    )
                      .split('-')
                      .reverse()
                      .join('/')}`
                  : t(
                      'Chọn ngày bắt đầu và giờ trên lịch.',
                      'Select a start date and time slot on the schedule.',
                    )}
            </p>
          </div>
        ) : (
          <>
            <button
              className="visual-cart-toggle"
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded
                ? t('⌄ Thu gọn giỏ', '⌄ Hide cart')
                : t(
                    `⌃ Xem ${cart.length} ô đã chọn`,
                    `⌃ View ${cart.length} selected slots`,
                  )}
            </button>
            {expanded && (
              <div className="visual-cart-items">
                {sorted.length ? (
                  sorted.map((item) => (
                    <div key={slotKey(item)}>
                      <span>
                        <strong>{item.courtName}</strong> ·{' '}
                        {item.date.split('-').reverse().join('/')} · {item.from}
                        –{item.to}
                      </span>
                      <strong>{money(item.amount)}</strong>
                      <button
                        type="button"
                        aria-label={`${t('Bỏ', 'Remove')} ${item.courtName}, ${item.date}, ${item.from}`}
                        disabled={busy}
                        onClick={() => toggle(item)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                ) : (
                  <p>
                    {t(
                      'Giỏ đang trống. Chọn các ô giờ trên lịch để bắt đầu.',
                      'Your cart is empty. Select time slots on the grid to start.',
                    )}
                  </p>
                )}
              </div>
            )}
            <div className="visual-cart-totals">
              <strong>
                {t('Tổng giờ:', 'Total time:')}{' '}
                {durationLabel(cart.length * 30)}
              </strong>
              {cart.length > 0 && (
                <button
                  type="button"
                  className="visual-clear-cart"
                  disabled={busy}
                  onClick={() => {
                    setCart([])
                    setError('')
                  }}
                >
                  {t(
                    `Bỏ chọn tất cả (${cart.length} ô)`,
                    `Clear all (${cart.length} slots)`,
                  )}
                </button>
              )}
              <strong>
                {t('Tổng tiền:', 'Total:')} {money(total)}
              </strong>
            </div>
          </>
        )}
        {error && (
          <p className="visual-cart-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="visual-next"
          disabled={
            (recurring ? !validDayCount : !cart.length) ||
            !available ||
            busy ||
            auth.status !== 'ready'
          }
          onClick={() => {
            void next()
          }}
        >
          {busy
            ? t('ĐANG KIỂM TRA…', 'CHECKING…')
            : t('TIẾP THEO', 'CONTINUE')}
        </button>
      </section>
      {quote && (
        <BookingCheckout
          key={`${quote.quoteHash}:${auth.session?.user?.id ?? 'guest'}`}
          quote={quote}
          user={auth.session?.user ?? null}
          close={() => setQuote(null)}
          retry={resource.retry}
          available={available}
        />
      )}
    </div>
  )
}
