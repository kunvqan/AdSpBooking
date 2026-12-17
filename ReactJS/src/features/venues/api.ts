import { API_URL, requestJson } from '../../lib/api'

export const imageUrl = (path: string) =>
  new URL(path, new URL(API_URL, window.location.origin)).href
import type {
  CourtPrices,
  VenueDetail,
  VenueList,
  VenueMapResult,
} from './types'

export function getVenueMap(
  query: string,
  bounds: string,
  signal: AbortSignal,
) {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  if (bounds) params.set('bbox', bounds)
  return requestJson<VenueMapResult>(
    `/venues/map${params.size ? `?${params}` : ''}`,
    signal,
  )
}

export function getVenues(
  query: string,
  page: number,
  signal: AbortSignal,
  province = '',
  ward = '',
) {
  const params = new URLSearchParams({ page: String(page), pageSize: '6' })
  if (query) params.set('q', query)
  if (province) params.set('province', province)
  if (ward) params.set('ward', ward)
  return requestJson<VenueList>(`/venues?${params}`, signal)
}

export function getVenue(id: number, signal: AbortSignal) {
  return requestJson<VenueDetail>(`/venues/${id}`, signal)
}

export function getManagedVenue(id: number, signal: AbortSignal) {
  return requestJson<VenueDetail>(`/management/venues/${id}`, signal)
}

export function getCourtPrices(id: number, date: string, signal: AbortSignal) {
  return requestJson<CourtPrices>(
    `/courts/${id}/prices?${new URLSearchParams({ date })}`,
    signal,
  )
}
