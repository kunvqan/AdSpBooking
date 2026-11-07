export type Bounds = [number, number, number, number]

export function readBounds(value: string): Bounds | null {
  const parts = value.split(',').map((part) => part.trim())
  if (
    parts.length !== 4 ||
    parts.some((part) => !/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(part))
  )
    return null
  const [west, south, east, north] = parts.map(Number)
  if (
    ![west, south, east, north].every(Number.isFinite) ||
    west < -180 ||
    east > 180 ||
    south < -90 ||
    north > 90 ||
    west >= east ||
    south >= north
  )
    return null
  return [west, south, east, north]
}

export function venueReturnTo(value: unknown): string {
  return typeof value === 'string' &&
    (value === '/venues' ||
      value.startsWith('/venues?') ||
      value === '/venues/map' ||
      value.startsWith('/venues/map?'))
    ? value
    : '/venues'
}
