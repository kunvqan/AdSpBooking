export const courtStatuses = {
  ACTIVE: 'Đang hoạt động',
  MAINTENANCE: 'Đang bảo trì',
  INACTIVE: 'Ngừng hoạt động',
}

export function courtStatus(status: string) {
  switch (status) {
    case 'ACTIVE':
      return courtStatuses.ACTIVE
    case 'MAINTENANCE':
      return courtStatuses.MAINTENANCE
    case 'INACTIVE':
    case 'CLOSED':
      return courtStatuses.INACTIVE
    default:
      return 'Chưa xác định trạng thái'
  }
}
