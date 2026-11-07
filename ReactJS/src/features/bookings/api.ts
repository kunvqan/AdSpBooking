import { requestJson } from '../../lib/api'
import type {
  Availability,
  Booking,
  BookingList,
  VenueAvailability,
} from './types'

export async function getAvailability(
  courtId: number,
  date: string,
  signal: AbortSignal,
): Promise<Availability> {
  const result = await requestJson<Availability>(
    `/courts/${courtId}/availability?${new URLSearchParams({ date })}`,
    signal,
  )
  return { ...result, receivedAt: Date.now() }
}
export async function getBooking(
  id: number,
  token: string | undefined,
  signal: AbortSignal,
): Promise<Booking> {
  const result = await requestJson<Booking>(`/bookings/${id}`, signal, {
    headers: token ? { 'X-Booking-Token': token } : {},
  })
  return { ...result, receivedAt: Date.now() }
}
export function getMyBookings(page: number, signal: AbortSignal) {
  return requestJson<BookingList>(
    `/me/bookings?${new URLSearchParams({ page: String(page) })}`,
    signal,
  )
}
export async function getVenueAvailability(
  id: number,
  date: string,
  signal: AbortSignal,
): Promise<VenueAvailability> {
  const result = await requestJson<VenueAvailability>(
    `/venues/${id}/availability?${new URLSearchParams({ date })}`,
    signal,
  )
  return { ...result, receivedAt: Date.now() }
}
