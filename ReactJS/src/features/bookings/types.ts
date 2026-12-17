export type SlotState =
  'AVAILABLE' | 'HELD' | 'BOOKED' | 'UNAVAILABLE' | 'PAST' | 'NO_PRICE'
export type BookingStatus =
  'PENDING_PAYMENT' | 'CONFIRMED' | 'EXPIRED' | 'RELEASED' | 'CANCELLED'
export type CancellationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type RescheduleSlot = {
  weekdays?: number[]
  courtId: number
  courtName: string
  startsAt: string
  endsAt: string
}
export type RescheduleRecord = {
  id: number
  previous: RescheduleSlot
  next: RescheduleSlot
  changedAt: string
}

export function rescheduleSlotText(slot: RescheduleSlot, lang: 'vi' | 'en' = 'vi') {
  const first = bookingDate(slot.startsAt)
  const last = bookingDate(slot.endsAt)
  const dates =
    first === last
      ? first
      : `${first} ${lang === 'en' ? 'to' : 'đến'} ${last}, ${repeatText(slot.weekdays, lang)}`
  return `${slot.courtName} · ${dates} · ${bookingTime(slot.startsAt)}–${bookingTime(slot.endsAt)}`
}
export const cancellationStatusNames: Record<CancellationStatus, string> = {
  PENDING: 'Chờ duyệt hủy',
  APPROVED: 'Đã duyệt hủy',
  REJECTED: 'Đã từ chối hủy',
}
export type CancellationRequest = {
  id: number
  status: CancellationStatus
  reason: string
  response: string | null
  requestedAt: string
  decidedAt: string | null
  decidedBy: string | null
}
export const bookingStatusNames: Record<BookingStatus, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  CONFIRMED: 'Đã xác nhận',
  EXPIRED: 'Hết hạn giữ chỗ',
  RELEASED: 'Đã bỏ giữ chỗ',
  CANCELLED: 'Đã hủy',
}
export const slotStateNames: Record<SlotState, string> = {
  AVAILABLE: 'Còn trống',
  HELD: 'Đang giữ chỗ',
  BOOKED: 'Đã đặt',
  UNAVAILABLE: 'Không phục vụ',
  PAST: 'Đã qua',
  NO_PRICE: 'Chưa có giá',
}
export type Availability = {
  courtId: number
  date: string
  courtStatus: string
  serverNow: string
  receivedAt: number
  slots: {
    from: string
    to: string
    state: SlotState
    hourlyRate: string | null
    amount: string | null
  }[]
}
export type SelectedSlot = { courtId: number; date: string; from: string }
export type Selection = { slots: SelectedSlot[] }
export type RecurringSelection = SelectedSlot & {
  to: string
  recurringDays: number
  weekdays?: number[]
}
export const weekdayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
export const weekdayNamesEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const weekOrder = [1, 2, 3, 4, 5, 6, 0]
export function repeatText(weekdays?: number[], lang: 'vi' | 'en' = 'vi') {
  if (!weekdays || weekdays.length === 7) return lang === 'en' ? 'Daily' : 'Hằng ngày'
  const names = lang === 'en' ? weekdayNamesEn : weekdayNames
  return weekOrder.filter((day) => weekdays.includes(day)).map((day) => names[day]).join(', ')
}
export type BookingQuote = Selection & {
  venueId: number
  venueName: string
  courtCount: number
  totalMinutes: number
  total: string
  recurring?: RecurringSelection
  originalTotal?: string
  quoteHash: string
  holdSeconds: number
  blocks: {
    courtId: number
    courtName: string
    date: string
    from: string
    to: string
    hourlyRate: string
    amount: string
  }[]
}
export type BookingRequest = (Selection | RecurringSelection) & {
  contactName: string
  contactPhone: string
  contactEmail?: string
  quoteHash: string
}
export type CreateBooking = BookingRequest & { requestKey: string }
export type Booking = {
  id: number
  type: 'CASUAL' | 'RECURRING'
  status: BookingStatus
  total: string
  isGuest: boolean
  paymentEnabled: boolean
  canPay: boolean
  canRelease: boolean
  canRequestCancellation: boolean
  canReschedule: boolean
  rescheduleHistory?: RescheduleRecord[]
  cancellation: CancellationRequest | null
  payments: {
    reference: string
    provider: 'VNPAY'
    status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'EXPIRED'
    processingStatus:
      'UNPROCESSED' | 'APPLIED' | 'NOT_APPLICABLE' | 'NEEDS_REVIEW'
    amount: string
    responseCode: string | null
    gatewayStatus: string | null
    gatewayTransaction: string | null
    paidAt: string | null
    expiresAt: string
    createdAt: string
    reviewReason: string | null
  }[]
  courtCount: number
  totalMinutes: number
  contact: { name: string; phone: string; email: string | null }
  court: { id: number; name: string }
  venue: { id: number; name: string; address: string }
  startsAt: string
  endsAt: string
  holdExpiresAt: string
  createdAt: string
  serverNow: string
  receivedAt: number
  timeZone: string
  guestAccessToken?: string
  blocks: {
    id: number
    courtId: number
    courtName: string
    startsAt: string
    endsAt: string
    hourlyRate: string
    discountRate: string
    amount: string
  }[]
}
export type BookingList = {
  total: number
  page: number
  totalPages: number
  items: Booking[]
}
export type VenueAvailability = {
  venueId: number
  date: string
  serverNow: string
  receivedAt: number
  courts: {
    id: number
    name: string
    status: string
    slots: Availability['slots']
  }[]
}
export const durationText = (minutes: number) =>
  minutes < 60
    ? `${minutes} phút`
    : `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`

export const money = (value: string) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 2,
  }).format(Number(value))
export const bookingDate = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value))
export const bookingTime = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
