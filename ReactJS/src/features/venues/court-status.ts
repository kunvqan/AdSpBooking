export const courtStatuses = {
  ACTIVE: 'Đang hoạt động',
  MAINTENANCE: 'Đang bảo trì',
  INACTIVE: 'Ngừng hoạt động',
}

export const courtStatusesEn = {
  ACTIVE: 'Active',
  MAINTENANCE: 'Under maintenance',
  INACTIVE: 'Inactive',
}

export function courtStatus(status: string, lang: 'vi' | 'en' = 'vi') {
  const map = lang === 'en' ? courtStatusesEn : courtStatuses
  switch (status) {
    case 'ACTIVE':
      return map.ACTIVE
    case 'MAINTENANCE':
      return map.MAINTENANCE
    case 'INACTIVE':
    case 'CLOSED':
      return map.INACTIVE
    default:
      return lang === 'en' ? 'Unknown status' : 'Chưa xác định trạng thái'
  }
}
