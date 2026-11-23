import { useCallback, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { venueReturnTo } from '../maps/map-state'
import { useAuth } from '../auth/auth.context'
import type { VenueDetail } from '../venues/types'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { getVenueAvailability } from './api'
import { usePollingResource, useVenueUpdates } from './usePollingResource'
import { BookingCheckout } from './BookingCheckout'
import { durationText, money, slotStateNames, weekdayNames, weekOrder } from './types'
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
const weekday = (date: string) =>
  ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][
    new Date(date + 'T00:00:00Z').getUTCDay()
  ]
const hourLabels = Array.from(
  { length: 34 },
  (_, index) =>
    `${String(6 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
)

export function VisualBooking({ venue }: { venue: VenueDetail }) {
  const location = useLocation()
  const returnTo = venueReturnTo(location.state?.from)
  const auth = useAuth(),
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
      setError(cause instanceof Error ? cause.message : 'Chưa thể xem tiền.')
      resource.retry()
    } finally {
      setBusy(false)
    }
  }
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
          aria-label="Quay lại thông tin cụm sân"
        >
          ‹
        </Link>
        <div>
          <h1>ĐẶT LỊCH THEO SÂN – TRỰC QUAN</h1>
          <p>{venue.name}</p>
        </div>
        <button
          type="button"
          className="visual-refresh"
          onClick={resource.retry}
        >
          Cập nhật lịch
        </button>
      </header>
      <div className="visual-calendar">
        <div className="visual-month-row">
          <label className="visual-month-label">
            Tháng {Number(anchor.slice(5, 7))}, {anchor.slice(0, 4)}{' '}
            <span aria-hidden="true">⌄</span>
            <input
              aria-label="Tháng xem lịch"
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
              aria-label="Các ngày trước"
              disabled={busy || anchor <= today}
              onClick={() => {
                const previous = addDays(anchor, -14)
                setAnchor(previous < today ? today : previous)
              }}
            >
              ‹
            </button>
            <button
              aria-label="Các ngày tiếp theo"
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
              className={`${day === date ? 'date-selected' : ''} ${['CN', 'T7'].includes(weekday(day)) ? 'date-weekend' : ''}`}
              aria-pressed={day === date}
              disabled={busy || day < today}
              onClick={() => {
                setParams({ date: day })
                if (day !== date) setRecurringSlot(null)
                setError('')
              }}
            >
              <span>{day === today ? 'Hôm nay' : weekday(day)}</span>
              <strong>
                {day.slice(8)}/{day.slice(5, 7)}
              </strong>
            </button>
          ))}
        </div>
      </div>
      <div className="visual-legend">
        <span className="visual-legend-empty">Trống</span>
        <span className="visual-legend-held">Đang giữ chỗ</span>
        <span className="visual-legend-booked">Đã đặt</span>
        <span className="visual-legend-locked">Khóa / không phục vụ</span>
        <span className="visual-legend-selected">Đang chọn</span>
        <Link to={`/venues/${venue.id}`} state={{ from: returnTo }}>
          Xem sân &amp; bảng giá
        </Link>
      </div>
      <div
        className="visual-booking-mode"
        role="group"
        aria-label="Hình thức đặt sân"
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
            {fixed ? 'Đặt lịch cố định' : 'Đặt vãng lai'}
          </button>
        ))}
      </div>
      <p className="visual-instruction">
        {recurring
          ? 'Chọn ô giờ trống cho buổi đầu tiên, sau đó chọn các thứ muốn chơi. Các buổi dùng cùng sân, cùng khung giờ và được giảm 10%.'
          : 'Chọn ô trống để thêm vào giỏ, nhấn lại để bỏ chọn. Mỗi ô 30 phút · Giờ Việt Nam. Chỉ giữ chỗ sau khi bạn xác nhận đơn.'}
      </p>
      {!data && !resource.error && (
        <LoadingState message="Đang tải lịch sân…" />
      )}
      {resource.error && (
        <ErrorState message={resource.error.message} retry={resource.retry} />
      )}
      {data && (
        <div
          className="visual-timeline-scroll"
          role="region"
          aria-label="Lịch trống theo sân"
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
                  Sân / {date.slice(8)}/{date.slice(5, 7)}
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
                      <span>Cầu lông</span>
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
                            aria-label={`${court.name}, ${date}, ${slot.from}–${slot.to}, ${isSelected ? 'Đang chọn' : slotStateNames[slot.state]}`}
                            title={`${court.name} · ${slot.from}–${slot.to} · ${isSelected ? 'Đang chọn' : slotStateNames[slot.state]}${slot.amount !== null ? ` · ${money(slot.amount)}` : ''}`}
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
                    Cụm sân chưa có sân để đặt lịch.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <div className="visual-zoom">
        <label htmlFor="timeline-zoom">Độ rộng ô giờ</label>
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
      <section className="visual-cart" aria-label="Giỏ đặt sân">
        {recurring ? (
          <div className="visual-recurring-fields">
            <label>
              Thời hạn lịch (ngày)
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
              Lặp lại
              <select
                value={weekdays ? 'weekly' : 'daily'}
                disabled={busy}
                onChange={(event) => {
                  setExtraWeekdays(event.target.value === 'weekly' ? [] : null)
                  setError('')
                }}
              >
                <option value="daily">Hằng ngày</option>
                <option value="weekly">Chọn thứ trong tuần</option>
              </select>
            </label>
            {weekdays && (
              <fieldset className="recurring-weekdays">
                <legend>Thứ muốn chơi (gồm thứ của buổi đầu)</legend>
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
                    {weekdayNames[day]}
                  </label>
                ))}
              </fieldset>
            )}
            {recurringSlot && (
              <label>
                Giờ kết thúc mỗi buổi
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
                ? 'Chọn từ 30 đến 90 ngày.'
                : recurringSlot?.date === date
                  ? `${recurringSlot.courtName} · ${sessions} buổi · ${recurringSlot.from}–${recurringTo} · ${date.split('-').reverse().join('/')} đến ${addDays(
                      date,
                      dayCount - 1,
                    )
                      .split('-')
                      .reverse()
                      .join('/')}`
                  : 'Chọn ngày bắt đầu và giờ trên lịch.'}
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
              {expanded ? '⌄ Thu gọn giỏ' : `⌃ Xem ${cart.length} ô đã chọn`}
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
                        aria-label={`Bỏ ${item.courtName}, ${item.date}, ${item.from}`}
                        disabled={busy}
                        onClick={() => toggle(item)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                ) : (
                  <p>Giỏ đang trống. Chọn các ô giờ trên lịch để bắt đầu.</p>
                )}
              </div>
            )}
            <div className="visual-cart-totals">
              <strong>Tổng giờ: {durationText(cart.length * 30)}</strong>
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
                  Bỏ chọn tất cả ({cart.length} ô)
                </button>
              )}
              <strong>Tổng tiền: {money(total)}</strong>
            </div>
          </>
        )}
        {error && (
          <p className="visual-cart-error" role="alert">
            {error}
          </p>
        )}
        <button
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
          {busy ? 'ĐANG KIỂM TRA…' : 'TIẾP THEO'}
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
