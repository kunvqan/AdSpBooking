export type VenueSummary = {
  id: number
  name: string
  address: string
  courtCount: number
  activeCourtCount: number
}

export type VenueList = {
  items: VenueSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type Court = {
  id: number
  name: string
  status: string
  kinhDo: number | null
  viDo: number | null
}

export type VenueDetail = {
  id: number
  name: string
  address: string
  opensAt: string
  closesAt: string
  blockMinutes: number
  timeZone: string
  courts: Court[]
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
