import { requestJson } from '../../lib/api'
import type {
  Booking,
  BookingStatus,
  CancellationRequest,
  CancellationStatus,
  RescheduleRecord,
} from './types'

type PaymentStatus = Booking['payments'][number]['status']

type ManagedBookingSummary = {
  id: number
  contactName: string
  isGuest: boolean
  status: BookingStatus
  cancellationStatus: CancellationStatus | null
  paymentStatus: PaymentStatus | 'NEEDS_REVIEW' | null
  total: string
  createdAt: string
  courts: { id: number; name: string }[]
  firstSlot: { startsAt: string; endsAt: string } | null
  slotCount: number
}

type ManagedBookings = {
  venue: { id: number; name: string }
  courts: ManagedBookingSummary['courts']
  page: number
  total: number
  totalPages: number
  items: ManagedBookingSummary[]
}

type ManagedBookingDetail = ManagedBookingSummary & {
  cancellation: CancellationRequest | null
  canApproveCancellation: boolean
  canOpenCancellationChat: boolean
  rescheduleHistory: RescheduleRecord[]
  venue: ManagedBookings['venue']
  contact: { phone: string; email: string | null }
  slots: {
    id: number
    courtName: string
    startsAt: string
    endsAt: string
    status: 'ACTIVE' | 'CANCELLED'
    hourlyRate: string
    amount: string
  }[]
  payments: {
    reference: string
    transactionId: string | null
    provider: 'VNPAY'
    status: PaymentStatus
    needsReview: boolean
    amount: string
    createdAt: string
    paidAt: string | null
  }[]
}

export const managementBookingsPath = (venueId: string | number) =>
  `/management/venues/${venueId}/bookings`

export function getManagedBookings(
  venueId: string,
  search: string,
  signal: AbortSignal,
) {
  return requestJson<ManagedBookings>(
    managementBookingsPath(venueId) + search,
    signal,
  )
}

export function getManagedBooking(
  venueId: string,
  bookingId: string,
  signal: AbortSignal,
) {
  return requestJson<ManagedBookingDetail>(
    `${managementBookingsPath(venueId)}/${bookingId}`,
    signal,
  )
}

const paymentNames: Record<PaymentStatus | 'NEEDS_REVIEW', string> = {
  PENDING: 'Đang chờ kết quả',
  SUCCEEDED: 'Đã thanh toán',
  FAILED: 'Thanh toán thất bại',
  CANCELLED: 'Đã hủy giao dịch',
  EXPIRED: 'Giao dịch hết hạn',
  NEEDS_REVIEW: 'Thanh toán cần kiểm tra',
}

export const paymentName = (status: ManagedBookingSummary['paymentStatus']) =>
  status ? paymentNames[status] : 'Chưa có giao dịch'
