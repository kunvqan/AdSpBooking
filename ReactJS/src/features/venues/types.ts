export type VenueSummary = {
  id: number
  name: string
  address: string
  courtCount: number
  activeCourtCount: number
  coverImageUrl?: string | null
  published?: boolean
}

export type VenueList = {
  items: VenueSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type VenueMapItem = VenueSummary & {
  kinhDo: number
  viDo: number
  opensAt: string
  closesAt: string
  timeZone: string
}

export type VenueMapResult = {
  items: VenueMapItem[]
  total: number
  limit: number
  truncated: boolean
}

export type Court = {
  id: number
  name: string
  status: string
}

export type VenueDetail = {
  id: number
  name: string
  address: string
  kinhDo: number | null
  viDo: number | null
  opensAt: string
  closesAt: string
  blockMinutes: number
  timeZone: string
  courts: Court[]
  phone: string | null
  published: boolean
  images: { id: number; url: string }[]
}

export type CourtPrices = {
  courtId: number
  date: string
  weekday: number
  opensAt: string
  closesAt: string
  blockMinutes: number
  timeZone: string
  periods: {
    from: string
    to: string
    hourlyRate: string | null
    blockPrice: string | null
    source: 'date' | 'weekday' | 'missing'
  }[]
}
