import { useCallback, useState, type FormEvent } from 'react'
import { ErrorState, LoadingState } from '../../components/RequestState'
import { useApiResource } from '../../lib/useApiResource'
import { useAuth } from '../auth/auth.context'
import { getVenue } from '../venues/api'
import { bookingDate, bookingTime, durationText, money, rescheduleSlotText } from './types'
import type { Booking, RescheduleSlot } from './types'

type Quote = {
  previous: RescheduleSlot
  next: RescheduleSlot
  previousTotal: string
  nextTotal: string
  canConfirm: boolean
  quoteHash: string
}

const dateInput = (time: string) =>
  bookingDate(time).split('/').reverse().join('-')
const minutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}
const clockText = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`

export function BookingReschedule({
  booking,
  close,
  onChanged,
}: {
  booking: Booking
  close: () => void
  onChanged: () => void
}) {
  const { post } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => getVenue(booking.venue.id, signal),
    [booking.venue.id],
  )
  const { resource, retry } = useApiResource(
    `reschedule-venue:${booking.venue.id}`,
    load,
  )
  const [sourceId, setSourceId] = useState<number | null>(null)
  const [count, setCount] = useState(1)
  const [courtId, setCourtId] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [from, setFrom] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const recurring = booking.type === 'RECURRING'
  const upcoming = booking.blocks.filter(
    (block) => block.startsAt > booking.serverNow,
  )
  const source = upcoming.find((block) => block.id === sourceId) ?? upcoming[0]
  const following: Booking['blocks'] = []
  if (source) {
    let expected = source.startsAt
    for (const block of upcoming) {
      if (block.courtId !== source.courtId || block.startsAt < expected)
        continue
      if (block.startsAt !== expected) break
      following.push(block)
      expected = block.endsAt
    }
  }
  const venue = resource.status === 'success' ? resource.data : null
  const courts =
    venue?.courts.filter((court) => court.status === 'ACTIVE') ?? []
  const targetCourt =
    courts.find((court) => court.id === (courtId ?? source?.courtId)) ??
    courts[0]
  const duration =
    (recurring ? following.length : Math.min(count, following.length)) *
    (venue?.blockMinutes ?? 30)
  const startTimes: string[] = []
  if (venue && duration > 0) {
    for (
      let start = minutes(venue.opensAt);
      start + duration <= minutes(venue.closesAt);
      start += venue.blockMinutes
    )
      startTimes.push(clockText(start))
  }
  const targetDate = date ?? (source ? dateInput(source.startsAt) : '')
  const requestedFrom = from || (source ? bookingTime(source.startsAt) : '')
  const targetFrom = startTimes.includes(requestedFrom)
    ? requestedFrom
    : (startTimes[0] ?? '')

  function resetQuote() {
    setQuote(null)
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!source || !targetCourt || !targetDate || !targetFrom || busy) return
    const body = {
      courtId: targetCourt.id,
      date: targetDate,
      from: targetFrom,
      ...(!recurring
        ? { blockIds: following.slice(0, count).map((block) => block.id) }
        : {}),
    }
    setBusy(true)
    setError('')
    try {
      if (quote?.canConfirm) {
        await post(`/bookings/${booking.id}/reschedule`, {
          ...body,
          quoteHash: quote.quoteHash,
        })
        onChanged()
      } else {
        setQuote(
          await post<Quote>(`/bookings/${booking.id}/reschedule/quote`, body),
        )
      }
    } catch (cause) {
      setQuote(null)
      setError(
        cause instanceof Error
          ? cause.message
          : 'Chưa thể đổi lịch. Hãy thử lại.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="management-card booking-cancellation"
      aria-label="Đổi lịch hoặc đổi sân"
      onSubmit={(event) => void submit(event)}
    >
      <h2>Đổi lịch / Đổi sân</h2>
      <p>
        {recurring
          ? 'Chọn sân, ngày và giờ cho buổi đầu tiên. Các buổi sau dịch theo cùng số ngày, giữ khoảng cách giữa các buổi và thời lượng chơi.'
          : 'Chọn phần lịch muốn chuyển. Chỗ mới có cùng thời lượng.'}
      </p>
      {resource.status === 'loading' && (
        <LoadingState message="Đang tải danh sách sân…" />
      )}
      {resource.status === 'error' && (
        <ErrorState message={resource.error.message} retry={retry} />
      )}
      {venue && source && (
        <>
          {!recurring && (
            <div className="booking-selection">
              <label>
                Bắt đầu từ ô đã đặt
                <select
                  value={source.id}
                  disabled={busy}
                  onChange={(event) => {
                    setSourceId(Number(event.target.value))
                    setCount(1)
                    setCourtId(null)
                    setDate(null)
                    setFrom('')
                    resetQuote()
                  }}
                >
                  {upcoming.map((block) => (
                    <option key={block.id} value={block.id}>
                      {rescheduleSlotText(block)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Thời lượng chuyển
                <select
                  value={Math.min(count, following.length)}
                  disabled={busy}
                  onChange={(event) => {
                    setCount(Number(event.target.value))
                    resetQuote()
                  }}
                >
                  {following.map((block, index) => (
                    <option key={block.id} value={index + 1}>
                      {durationText((index + 1) * venue.blockMinutes)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div className="booking-selection">
            <label>
              Sân mới
              <select
                value={targetCourt?.id ?? ''}
                disabled={busy || !courts.length}
                onChange={(event) => {
                  setCourtId(Number(event.target.value))
                  resetQuote()
                }}
              >
                {courts.map((court) => (
                  <option key={court.id} value={court.id}>
                    {court.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ngày bắt đầu mới
              <input
                type="date"
                min={dateInput(booking.serverNow)}
                value={targetDate}
                disabled={busy}
                required
                onChange={(event) => {
                  setDate(event.target.value)
                  resetQuote()
                }}
              />
            </label>
            <label>
              Giờ bắt đầu mới
              <select
                value={targetFrom}
                disabled={busy || !startTimes.length}
                onChange={(event) => {
                  setFrom(event.target.value)
                  resetQuote()
                }}
              >
                {startTimes.map((time) => (
                  <option key={time}>{time}</option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      {venue && !courts.length && (
        <p role="alert">Cụm sân hiện không có sân hoạt động để đổi.</p>
      )}
      {quote && (
        <div aria-live="polite">
          <p>
            Lịch cũ: {rescheduleSlotText(quote.previous)} ·{' '}
            {money(quote.previousTotal)}
          </p>
          <p>
            Lịch mới: {rescheduleSlotText(quote.next)} ·{' '}
            {money(quote.nextTotal)}
          </p>
          {!quote.canConfirm && (
            <p role="alert">
              Giá lịch mới khác giá đã trả. Hãy chọn lịch có cùng giá.
            </p>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="booking-actions">
        <button
          type="button"
          className="button button-secondary"
          disabled={busy}
          onClick={close}
        >
          Đóng
        </button>
        <button
          className="button button-primary"
          disabled={
            busy ||
            !targetCourt ||
            !targetDate ||
            !targetFrom ||
            quote?.canConfirm === false
          }
        >
          {busy
            ? 'Đang xử lý…'
            : quote?.canConfirm
              ? 'Xác nhận đổi'
              : 'Kiểm tra lịch và giá'}
        </button>
      </div>
    </form>
  )
}
