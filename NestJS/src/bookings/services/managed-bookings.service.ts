import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  type TrangThaiDonDat,
  type TrangThaiYeuCauHuy,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { BookingClock } from '../scheduling/booking-clock.js';
import { AvailabilityGateway } from '../../realtime/realtime.module.js';
import {
  rescheduleHistoryDetails,
  rescheduleHistoryView,
} from './booking-reschedule.js';
import {
  bookingTransactionOptions,
  lockBooking,
} from '../scheduling/booking-locks.js';
import { localInstant } from '../scheduling/booking-time.js';
import type { DecideCancellationDto } from '../dto/booking-cancellation.dto.js';
import {
  canCancelOrder,
  cancellationDetails,
  cancellationView,
} from './booking-cancellation.js';

const PAGE_SIZE = 20;
const payments = {
  orderBy: [{ ngayTao: 'desc' }, { maThanhToan: 'desc' }],
  select: {
    maYeuCau: true,
    congThanhToan: true,
    trangThai: true,
    trangThaiXuLy: true,
    soTien: true,
    ngayTao: true,
    thoiDiem: true,
    maGiaoDichCong: true,
  },
} satisfies Prisma.DonDat$thanhToanArgs;

const slots = {
  orderBy: [{ batDau: 'asc' }, { maSan: 'asc' }],
  select: {
    maChiTiet: true,
    maSan: true,
    batDau: true,
    ketThuc: true,
    trangThai: true,
    donGiaGio: true,
    thanhTien: true,
    san: { select: { tenSan: true } },
  },
} satisfies Prisma.DonDat$chiTietDatSanArgs;

const summaryFields = {
  maDon: true,
  maTaiKhoan: true,
  tenLienHe: true,
  trangThai: true,
  tongTien: true,
  ngayTao: true,
  hanGiuCho: true,
  thanhToan: payments,
  chiTietDatSan: slots,
  yeuCauHuy: { ...cancellationDetails, select: { trangThai: true } },
} satisfies Prisma.DonDatSelect;

type SummaryRow = Prisma.DonDatGetPayload<{ select: typeof summaryFields }>;
type Filters = {
  page: number;
  date?: string;
  courtId?: number;
  status?: TrangThaiDonDat;
  cancellationStatus?: TrangThaiYeuCauHuy;
};

function scopedSlots(
  venueId: number,
  userId: number,
  filters: Partial<Filters> = {},
) {
  const start = filters.date ? localInstant(filters.date, 0) : undefined;
  return {
    maSan: filters.courtId,
    san: {
      maCumSan: venueId,
      cumSan: { phanCong: { some: { maTaiKhoan: userId } } },
    },
    ...(start && {
      batDau: { lt: new Date(start.getTime() + 86_400_000) },
      ketThuc: { gt: start },
    }),
  } satisfies Prisma.ChiTietDatSanWhereInput;
}

function scopedBooking(
  venueId: number,
  matchingSlot: Prisma.ChiTietDatSanWhereInput,
) {
  return {
    chiTietDatSan: {
      some: matchingSlot,
      every: { san: { maCumSan: venueId } },
    },
  } satisfies Prisma.DonDatWhereInput;
}

function statusFilter(
  status: TrangThaiDonDat | undefined,
  now: Date,
): Prisma.DonDatWhereInput {
  if (status === 'PENDING_PAYMENT')
    return { trangThai: status, hanGiuCho: { gt: now } };
  if (status === 'EXPIRED')
    return {
      OR: [
        { trangThai: 'EXPIRED' },
        { trangThai: 'PENDING_PAYMENT', hanGiuCho: { lte: now } },
      ],
    };
  return { trangThai: status };
}

function summarize(order: SummaryRow, now: Date) {
  const firstSlot = order.chiTietDatSan[0];
  const courts = new Map(
    order.chiTietDatSan.map((slot) => [slot.maSan, slot.san.tenSan]),
  );
  const paymentStatus = order.thanhToan.some(
    (payment) => payment.trangThaiXuLy === 'NEEDS_REVIEW',
  )
    ? 'NEEDS_REVIEW'
    : (order.thanhToan.find((payment) => payment.trangThai === 'SUCCEEDED')
        ?.trangThai ??
      order.thanhToan[0]?.trangThai ??
      null);

  return {
    id: order.maDon,
    contactName: order.tenLienHe,
    isGuest: order.maTaiKhoan === null,
    status:
      order.trangThai === 'PENDING_PAYMENT' && order.hanGiuCho <= now
        ? ('EXPIRED' as const)
        : order.trangThai,
    paymentStatus,
    cancellationStatus: order.yeuCauHuy[0]?.trangThai ?? null,
    total: order.tongTien.toFixed(2),
    createdAt: order.ngayTao.toISOString(),
    courts: [...courts].map(([id, name]) => ({ id, name })),
    firstSlot: firstSlot
      ? {
          startsAt: firstSlot.batDau.toISOString(),
          endsAt: firstSlot.ketThuc.toISOString(),
        }
      : null,
    slotCount: order.chiTietDatSan.length,
  };
}

@Injectable()
export class ManagedBookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: BookingClock,
    private readonly availabilityEvents: AvailabilityGateway,
  ) {}

  async list(venueId: number, userId: number, filters: Filters) {
    const now = this.clock.now();
    const matchingSlot = scopedSlots(venueId, userId, filters);
    const where: Prisma.DonDatWhereInput = {
      ...statusFilter(filters.status, now),
      ...scopedBooking(venueId, matchingSlot),
      ...(filters.cancellationStatus && {
        yeuCauHuy: { some: { trangThai: filters.cancellationStatus } },
      }),
    };
    return this.prisma.$transaction(async (tx) => {
      const venue = await tx.cumSan.findFirst({
        where: {
          maCumSan: venueId,
          phanCong: { some: { maTaiKhoan: userId } },
        },
        select: {
          tenCumSan: true,
          danhSachSan: {
            orderBy: { maSan: 'asc' },
            select: { maSan: true, tenSan: true },
          },
        },
      });
      if (!venue)
        throw new ForbiddenException(
          'Bạn chưa được phân công vào cụm sân này.',
        );
      if (
        filters.courtId &&
        !venue.danhSachSan.some((court) => court.maSan === filters.courtId)
      )
        throw new BadRequestException('Sân đã chọn không thuộc cụm sân này.');

      const total = await tx.donDat.count({ where });
      const rows = await tx.donDat.findMany({
        where,
        orderBy: [{ ngayTao: 'desc' }, { maDon: 'desc' }],
        skip: (filters.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          ...summaryFields,
          chiTietDatSan: { ...slots, where: matchingSlot },
        },
      });
      return {
        venue: { id: venueId, name: venue.tenCumSan },
        courts: venue.danhSachSan.map((court) => ({
          id: court.maSan,
          name: court.tenSan,
        })),
        page: filters.page,
        total,
        totalPages: Math.ceil(total / PAGE_SIZE),
        items: rows.map((order) => summarize(order, now)),
      };
    });
  }

  async detail(venueId: number, bookingId: number, userId: number) {
    const order = await this.prisma.donDat.findFirst({
      where: {
        maDon: bookingId,
        ...scopedBooking(venueId, scopedSlots(venueId, userId)),
      },
      select: {
        ...summaryFields,
        yeuCauHuy: cancellationDetails,
        lichSuDoiDatSan: rescheduleHistoryDetails,
        soDienThoaiLienHe: true,
        emailLienHe: true,
        chiTietDatSan: {
          ...slots,
          select: {
            ...slots.select,
            san: {
              select: { tenSan: true, cumSan: { select: { tenCumSan: true } } },
            },
          },
        },
      },
    });
    const firstSlot = order?.chiTietDatSan[0];
    if (!order || !firstSlot)
      throw new NotFoundException(
        'Không tìm thấy đơn đặt trong cụm sân bạn quản lý.',
      );

    const now = this.clock.now();
    return {
      ...summarize(order, now),
      cancellation: cancellationView(order.yeuCauHuy[0]),
      rescheduleHistory: rescheduleHistoryView(order.lichSuDoiDatSan),
      canOpenCancellationChat:
        order.yeuCauHuy[0]?.trangThai === 'APPROVED' &&
        order.yeuCauHuy[0].maNguoiXuLy === userId &&
        order.maTaiKhoan !== null &&
        order.maTaiKhoan !== userId,
      canApproveCancellation:
        order.yeuCauHuy[0]?.trangThai === 'PENDING' &&
        canCancelOrder(order.trangThai, order.chiTietDatSan, now),
      venue: { id: venueId, name: firstSlot.san.cumSan.tenCumSan },
      contact: { phone: order.soDienThoaiLienHe, email: order.emailLienHe },
      slots: order.chiTietDatSan.map((slot) => ({
        id: slot.maChiTiet,
        courtName: slot.san.tenSan,
        startsAt: slot.batDau.toISOString(),
        endsAt: slot.ketThuc.toISOString(),
        status: slot.trangThai,
        hourlyRate: slot.donGiaGio.toFixed(2),
        amount: slot.thanhTien.toFixed(2),
      })),
      payments: order.thanhToan.map((payment) => ({
        reference: payment.maYeuCau,
        transactionId: payment.maGiaoDichCong,
        provider: payment.congThanhToan,
        status: payment.trangThai,
        needsReview: payment.trangThaiXuLy === 'NEEDS_REVIEW',
        amount: payment.soTien.toFixed(2),
        createdAt: payment.ngayTao.toISOString(),
        paidAt: payment.thoiDiem?.toISOString() ?? null,
      })),
    };
  }

  async decideCancellation(
    venueId: number,
    bookingId: number,
    userId: number,
    dto: DecideCancellationDto,
  ) {
    const where = {
      maDon: bookingId,
      ...scopedBooking(venueId, scopedSlots(venueId, userId)),
    };
    const order = await this.prisma.donDat.findFirst({
      where,
      select: { chiTietDatSan: { select: { maSan: true } } },
    });
    if (!order)
      throw new NotFoundException(
        'Không tìm thấy đơn đặt trong cụm sân bạn quản lý.',
      );

    const result = await this.prisma.$transaction(async (tx) => {
      await lockBooking(
        tx,
        bookingId,
        order.chiTietDatSan.map((slot) => slot.maSan),
      );
      const current = await tx.donDat.findFirst({
        where,
        select: {
          trangThai: true,
          chiTietDatSan: { select: { batDau: true } },
          yeuCauHuy: {
            ...cancellationDetails,
            select: { maYeuCauHuy: true, trangThai: true },
          },
        },
      });
      if (!current)
        throw new NotFoundException(
          'Không tìm thấy đơn đặt trong cụm sân bạn quản lý.',
        );
      const request = current.yeuCauHuy[0];
      if (!request || request.trangThai !== 'PENDING')
        throw new ConflictException('Yêu cầu hủy không còn chờ xử lý.');

      const now = this.clock.now();
      if (dto.decision === 'APPROVED') {
        if (!canCancelOrder(current.trangThai, current.chiTietDatSan, now))
          throw new ConflictException(
            'Đơn đã đến giờ chơi hoặc không còn đủ điều kiện hủy.',
          );
        await tx.donDat.update({
          where: { maDon: bookingId },
          data: { trangThai: 'CANCELLED', ngayCapNhat: now },
        });
        await tx.chiTietDatSan.updateMany({
          where: { maDon: bookingId, trangThai: 'ACTIVE' },
          data: { trangThai: 'CANCELLED' },
        });
      }
      const updated = await tx.yeuCauHuy.update({
        where: { maYeuCauHuy: request.maYeuCauHuy },
        data: {
          trangThai: dto.decision,
          maNguoiXuLy: userId,
          ngayXuLy: now,
          phanHoi: dto.response || null,
        },
        select: cancellationDetails.select,
      });
      return cancellationView(updated);
    }, bookingTransactionOptions);
    if (dto.decision === 'APPROVED')
      this.availabilityEvents.notifyVenue(venueId);
    return result;
  }
}
