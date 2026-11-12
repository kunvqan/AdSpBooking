import type { VenueDetail } from '../venues/types'

export function googleMapsUrl(venue: Pick<VenueDetail, 'address'>): string {
  const query = venue.address.trim()
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}
