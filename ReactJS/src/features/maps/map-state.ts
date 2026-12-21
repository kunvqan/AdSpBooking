export type Bounds = [number, number, number, number]

const CITY_ALIASES: [RegExp, string][] = [
  [
    /^(?:TP\.?\s*HCM|TPHCM|(?:Thành phố|TP\.?)\s*Hồ Chí Minh|Hồ Chí Minh)$/i,
    'TP. Hồ Chí Minh',
  ],
  [/^(?:(?:Thành phố|TP\.?)\s*Hà Nội|Hà Nội)$/i, 'TP. Hà Nội'],
  [/^(?:(?:Thành phố|TP\.?)\s*Đà Nẵng|Đà Nẵng)$/i, 'TP. Đà Nẵng'],
  [/^(?:(?:Thành phố|TP\.?)\s*Cần Thơ|Cần Thơ)$/i, 'TP. Cần Thơ'],
  [/^(?:(?:Thành phố|TP\.?)\s*Hải Phòng|Hải Phòng)$/i, 'TP. Hải Phòng'],
  [/^(?:(?:Thành phố|TP\.?)\s*Huế|Huế)$/i, 'TP. Huế'],
]

function normalizeProvince(raw: string): string {
  const cleaned = raw.trim()
  const matched = CITY_ALIASES.find(([pattern]) => pattern.test(cleaned))
  if (matched) return matched[1]
  return cleaned.replace(/^Thành phố\s+/i, 'TP. ').replace(/^TP\s+/i, 'TP. ')
}

export function parseLocation(address: string): {
  province: string
  ward: string
} {
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(
      (part) =>
        Boolean(part) &&
        !/^\d{4,6}$/.test(part) &&
        !/^(?:việt nam|vietnam)$/i.test(part),
    )

  let province = ''
  let district = ''
  let ward = ''

  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]
    if (
      !province &&
      !/^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part) &&
      (/^(?:Tỉnh|TP\.?|Thành phố)\s+/i.test(part) ||
        /^(?:TP\.?\s*HCM|TPHCM|Hồ Chí Minh|Hà Nội|Đà Nẵng|Cần Thơ|Hải Phòng|Huế)$/i.test(
          part,
        ))
    ) {
      province = normalizeProvince(part)
      continue
    }
    if (
      !district &&
      (/^(?:Q\.|Quận|H\.|Huyện|TX\.|Thị xã)\s+/i.test(part) ||
        /^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part))
    ) {
      district = part
        .replace(/^Quận\s+/i, 'Q. ')
        .replace(/^Thành phố\s+/i, 'TP. ')
      continue
    }
    if (!ward && /^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn)\s+/i.test(part)) {
      ward = part
        .replace(/^P\.\s*/i, 'Phường ')
        .replace(/^X\.\s*/i, 'Xã ')
        .replace(/^TT\.\s*/i, 'Thị trấn ')
    }
  }

  if (!province && parts.length > 0) {
    const last = parts[parts.length - 1]
    if (
      !/^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn|Q\.|Quận|H\.|Huyện)\s+/i.test(last)
    ) {
      province = normalizeProvince(last)
    }
  }

  if (ward && /^Phường\s+\d+$/i.test(ward) && district) {
    ward = `${ward} (${district})`
  }

  return { province, ward }
}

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
