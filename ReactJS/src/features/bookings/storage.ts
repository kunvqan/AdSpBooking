import type { Booking, BookingRequest, CreateBooking } from './types'

type SavedBooking = {
  id: number
  token: string
  venueName: string
  startsAt: string
}
type PendingBooking = { actor: string; payload: CreateBooking }
const savedKey = 'adspbooking:guest-bookings'
const pendingKey = 'adspbooking:pending-booking'

export function savedBookings(): SavedBooking[] {
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(savedKey) ?? '[]')
    return Array.isArray(data)
      ? data
          .filter(
            (item): item is SavedBooking =>
              item &&
              Number.isSafeInteger(item.id) &&
              item.id > 0 &&
              typeof item.token === 'string' &&
              /^[a-f0-9]{64}$/.test(item.token) &&
              typeof item.venueName === 'string' &&
              typeof item.startsAt === 'string',
          )
          .slice(0, 20)
      : []
  } catch {
    return []
  }
}
export function saveBooking(order: Booking, token = order.guestAccessToken) {
  if (!order.isGuest || !token) return
  try {
    sessionStorage.setItem(
      savedKey,
      JSON.stringify(
        [
          {
            id: order.id,
            token,
            venueName: order.venue.name,
            startsAt: order.startsAt,
          },
          ...savedBookings().filter((b) => b.id !== order.id),
        ].slice(0, 20),
      ),
    )
  } catch {
    /* The receipt URL still carries the Guest access token. */
  }
}
export function bookingToken(id: number, hash: string): string | undefined {
  const fragment = new URLSearchParams(hash.replace(/^#/, '')).get('access')
  return fragment && /^[a-f0-9]{64}$/.test(fragment)
    ? fragment
    : savedBookings().find((b) => b.id === id)?.token
}
export function bookingLink(id: number, token?: string) {
  return `/bookings/${id}${token ? `#access=${token}` : ''}`
}

export function pendingBooking(): PendingBooking | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
    return data &&
      typeof data.actor === 'string' &&
      data.payload &&
      typeof data.payload.requestKey === 'string' &&
      typeof data.payload.quoteHash === 'string' &&
      ((Array.isArray(data.payload.slots) && data.payload.slots.length > 0) ||
        (Number.isInteger(data.payload.recurringDays) &&
          typeof data.payload.date === 'string' &&
          typeof data.payload.from === 'string' &&
          typeof data.payload.to === 'string' &&
          Number.isInteger(data.payload.courtId)))
      ? data
      : null
  } catch {
    return null
  }
}
let volatilePending: PendingBooking | null = null
export function prepareBooking(
  actor: string,
  payload: BookingRequest,
): CreateBooking {
  const previous = pendingBooking() ?? volatilePending
  if (previous?.actor === actor) {
    const { requestKey, ...body } = previous.payload
    if (JSON.stringify(body) === JSON.stringify(payload))
      return { ...payload, requestKey }
  }
  const result = { ...payload, requestKey: crypto.randomUUID() }
  volatilePending = { actor, payload: result }
  try {
    sessionStorage.setItem(pendingKey, JSON.stringify(volatilePending))
  } catch {
    /* Keep the key in memory for retry. */
  }
  return result
}
export function clearPendingBooking() {
  volatilePending = null
  try {
    sessionStorage.removeItem(pendingKey)
  } catch {
    /* Storage can be disabled. */
  }
}
