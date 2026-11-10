import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { authConfig } from '../../config/auth.config.js';
import { vnpayConfig } from '../../config/vnpay.config.js';
import type { AuthUser } from '../../auth/auth.types.js';
import { calendarDate } from '../../venues/params.js';
import { COURT_HOURS, resolvePrices } from '../../venues/pricing.js';
import { BookingClock } from '../scheduling/booking-clock.js';
import { BookingHoldsService } from './booking-holds.service.js';
import {
  BOOKING_TIME_ZONE,
  HOLD_SECONDS,
  RECURRING_DISCOUNT,
  clockMinutes,
  clockText,
  localInstant,
  overlaps,
  selectionTimes,
} from '../scheduling/booking-time.js';
import type { CreateBookingDto, QuoteBookingDto } from '../dto/booking.dto.js';
import { normalizeSelection } from '../scheduling/booking-selection.js';
import {
  bookingTransactionOptions,
  lockBooking,
} from '../scheduling/booking-locks.js';
import {
  canCancelOrder,
  cancellationDetails,
  cancellationView,
} from './booking-cancellation.js';

const detailsInclude = {
  thanhToan: { orderBy: { maThanhToan: 'desc' as const } },
  yeuCauHuy: cancellationDetails,
  chiTietDatSan: {
    orderBy: { batDau: 'asc' as const },
    include: { san: { include: { cumSan: true } } },
  },
} as const;
type Booking = Prisma.DonDatGetPayload<{ include: typeof detailsInclude }>;
type Db = Pick<Prisma.TransactionClient, 'san' | 'bangGia' | 'chiTietDatSan'>;
export type BookingActor = { user: AuthUser | null; sessionId: string };

@Injectable()
export class BookingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BookingsService.name);
  private timer?: ReturnType<typeof setInterval>;
  private expiring = false;
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: BookingClock,
    private readonly holds: BookingHoldsService,
    @Inject(authConfig.KEY)
    private readonly settings: ConfigType<typeof authConfig>,
    @Inject(vnpayConfig.KEY)
    private readonly paymentSettings: ConfigType<typeof vnpayConfig>,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.expireDue().catch(() =>
        this.logger.error('Chưa cập nhật được đơn hết hạn.'),
      );
    }, 15000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async expireDue(): Promise<void> {
    if (this.expiring) return;
    this.expiring = true;
    try {
      const due = await this.prisma.donDat.findMany({
        where: {
          trangThai: 'PENDING_PAYMENT',
          hanGiuCho: { lte: this.clock.now() },
        },
        select: { maDon: true, chiTietDatSan: { select: { maSan: true } } },
        take: 100,
      });
      for (const order of due)
        await this.expireOrder(
          order.maDon,
          order.chiTietDatSan.map((b) => b.maSan),
        );
    } finally {
      this.expiring = false;
    }
  }

  private async expireOrder(id: number, courts: number[]): Promise<Booking> {
    return this.prisma.$transaction(async (tx) => {
      await lockBooking(tx, id, courts);
      const now = this.clock.now();
      await tx.donDat.updateMany({
        where: {
          maDon: id,
          trangThai: 'PENDING_PAYMENT',
          hanGiuCho: { lte: now },
        },
        data: { trangThai: 'EXPIRED', ngayCapNhat: now },
      });
      await tx.thanhToan.updateMany({
        where: { maDon: id, trangThai: 'PENDING', hanThanhToan: { lte: now } },
        data: { trangThai: 'EXPIRED', ngayCapNhat: now },
      });
      await tx.thanhToan.updateMany({
        where: {
          maDon: id,
          trangThai: 'EXPIRED',
          trangThaiXuLy: 'UNPROCESSED',
        },
        data: { trangThaiXuLy: 'NOT_APPLICABLE', ngayCapNhat: now },
      });
      return tx.donDat.findUniqueOrThrow({
        where: { maDon: id },
        include: detailsInclude,
      });
    }, bookingTransactionOptions);
  }

  private sign(scope: string, value: string): string {
    return createHmac('sha256', this.settings.session.secret)
      .update(`booking:${scope}:${value}`)
      .digest('hex');
  }
  private digest(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
  private requestHash(
    dto: CreateBookingDto,
    slots: ReturnType<typeof normalizeSelection>,
  ): string {
    return this.digest(
      JSON.stringify([
        slots,
        dto.contactName,
        dto.contactPhone,
        dto.contactEmail,
        dto.quoteHash,
        ...(dto.recurringDays ? [dto.recurringDays] : []),
      ]),
    );
  }
  private key(dto: CreateBookingDto, actor: BookingActor): string {
    return this.sign(
      'request',
      `${actor.user ? `account:${actor.user.id}` : `guest:${actor.sessionId}`}:${dto.requestKey}`,
    );
  }
  private guestToken(key: string): string {
    return this.sign('guest-access', key);
  }
  private hidden(): never {
    throw new NotFoundException(
      'Không tìm thấy đơn đặt hoặc bạn không có quyền xem.',
    );
  }
  authorize(
    order: Pick<Booking, 'maTaiKhoan' | 'maTraCuuHash'>,
    actor: BookingActor,
    token?: string,
  ): void {
    if (order.maTaiKhoan !== null && actor.user?.id === order.maTaiKhoan)
      return;
    if (
      order.maTaiKhoan === null &&
      order.maTraCuuHash &&
      token &&
      /^[a-f0-9]{64}$/.test(token)
    ) {
      const a = Buffer.from(this.digest(token), 'hex'),
        b = Buffer.from(order.maTraCuuHash, 'hex');
      if (a.length === b.length && timingSafeEqual(a, b)) return;
    }
    this.hidden();
  }
  private sameRequest(order: Booking, hash: string): Booking {
    if (order.noiDungYeuCauHash !== hash)
      throw new ConflictException(
        'Khóa yêu cầu đã dùng với nội dung khác. Vui lòng bắt đầu lượt đặt mới.',
      );
    return order;
  }

  private blocking(now: Date): Prisma.DonDatWhereInput {
    return {
      OR: [
        { trangThai: 'CONFIRMED' },
        { trangThai: 'PENDING_PAYMENT', hanGiuCho: { gt: now } },
      ],
    };
  }

  private async selection(
    db: Db,
    dto: QuoteBookingDto,
    now: Date,
    slots = normalizeSelection(dto),
  ) {
    const courtIds = [...new Set(slots.map((slot) => slot.courtId))];
    const courts = await db.san.findMany({
      where: { maSan: { in: courtIds } },
      include: { cumSan: true },
    });
    if (courts.length !== courtIds.length)
      throw new NotFoundException('Không tìm thấy sân.');
    if (new Set(courts.map((court) => court.maCumSan)).size !== 1)
      throw new BadRequestException(
        'Các sân trong một đơn phải thuộc cùng một cụm sân.',
      );
    if (courts.some((court) => court.trangThai !== 'ACTIVE'))
      throw new ConflictException(
        'Sân đang bảo trì hoặc ngừng hoạt động, không thể đặt.',
      );
    const calendars = [...new Set(slots.map((slot) => slot.date))].map((date) =>
      calendarDate(date),
    );
    const rules = await db.bangGia.findMany({
      where: {
        maSan: { in: courtIds },
        OR: [
          { ngayCuThe: { in: calendars } },
          {
            ngayCuThe: null,
            thuTrongTuan: {
              in: [...new Set(calendars.map((date) => date.getUTCDay()))],
            },
          },
        ],
      },
    });
    const blocks: {
      courtId: number;
      courtName: string;
      date: string;
      from: string;
      to: string;
      startsAt: Date;
      endsAt: Date;
      rate: Prisma.Decimal;
      originalAmount: Prisma.Decimal;
      amount: Prisma.Decimal;
    }[] = [];
    const discountRate = dto.recurringDays ? RECURRING_DISCOUNT : 0;
    const priceMultiplier = new Prisma.Decimal(1).minus(discountRate);
    let recurringSubtotal = new Prisma.Decimal(0);
    const pricesByCourt = new Map(
      courtIds.map((id) => [id, rules.filter((rule) => rule.maSan === id)]),
    );
    const periodsByDay = new Map<string, ReturnType<typeof resolvePrices>>();
    for (const slot of slots) {
      const start = clockMinutes(slot.from);
      const end = start + COURT_HOURS.blockMinutes;
      const times = selectionTimes(slot.date, slot.from, clockText(end), now);
      const key = `${slot.courtId}:${slot.date}`;
      let periods = periodsByDay.get(key);
      if (!periods) {
        periods = resolvePrices(
          pricesByCourt.get(slot.courtId) ?? [],
          times.calendar,
        );
        periodsByDay.set(key, periods);
      }
      const period = periods.find(
        (p) => clockMinutes(p.from) <= start && clockMinutes(p.to) >= end,
      );
      if (!period?.hourlyRate)
        throw new ConflictException(
          dto.recurringDays
            ? `Ngày ${slot.date.split('-').reverse().join('/')}, khung giờ ${slot.from}–${clockText(end)} chưa có bảng giá.`
            : 'Một phần khung giờ chưa có bảng giá, chưa thể đặt.',
        );
      const rate = new Prisma.Decimal(period.hourlyRate);
      if (rate.isNegative())
        throw new ConflictException(
          'Bảng giá chưa hợp lệ. Vui lòng liên hệ người quản lý sân.',
        );
      const base = rate.mul(COURT_HOURS.blockMinutes).div(60);
      let amount = base.toDecimalPlaces(2);
      if (discountRate) {
        const nextSubtotal = recurringSubtotal.add(base.mul(priceMultiplier));
        // Allocate whole VND while rounding the complete VNPay total only once.
        amount = nextSubtotal
          .toDecimalPlaces(0)
          .minus(recurringSubtotal.toDecimalPlaces(0));
        recurringSubtotal = nextSubtotal;
      }
      blocks.push({
        courtId: slot.courtId,
        courtName: courts.find((court) => court.maSan === slot.courtId)!.tenSan,
        date: slot.date,
        from: clockText(start),
        to: clockText(end),
        startsAt: times.startsAt,
        endsAt: times.endsAt,
        rate,
        originalAmount: base.toDecimalPlaces(2),
        amount,
      });
    }
    const total = blocks.reduce(
      (sum, block) => sum.add(block.amount),
      new Prisma.Decimal(0),
    );
    const quoteHash = this.sign(
      'quote',
      JSON.stringify([
        blocks.map((b) => [
          b.courtId,
          b.date,
          b.from,
          b.to,
          b.rate.toFixed(2),
          b.amount.toFixed(2),
        ]),
        total.toFixed(2),
        ...(dto.recurringDays ? [dto.recurringDays, discountRate] : []),
      ]),
    );
    return {
      court: courts[0],
      courtCount: courtIds.length,
      slots,
      blocks,
      total,
      discountRate,
      quoteHash,
    };
  }
  private async checkAvailable(
    db: Db,
    blocks: {
      courtId: number;
      date: string;
      from: string;
      startsAt: Date;
      endsAt: Date;
    }[],
    now: Date,
    recurring?: { from: string; to: string },
  ) {
    const intervals = recurring
      ? blocks
          .filter((block) => block.from === recurring.from)
          .map((block) => ({
            ...block,
            endsAt: localInstant(block.date, clockMinutes(recurring.to)),
          }))
      : blocks;
    const conflicts = await db.chiTietDatSan.findMany({
      where: {
        trangThai: 'ACTIVE',
        OR: intervals.map((block) => ({
          maSan: block.courtId,
          batDau: { lt: block.endsAt },
          ketThuc: { gt: block.startsAt },
        })),
        donDat: this.blocking(now),
      },
      take: recurring ? undefined : 1,
      select: { batDau: true, ketThuc: true },
    });
    if (!conflicts.length) return;
    const dates = recurring
      ? intervals
          .filter((interval) =>
            conflicts.some(
              (conflict) =>
                interval.startsAt < conflict.ketThuc &&
                interval.endsAt > conflict.batDau,
            ),
          )
          .map((interval) => interval.date.split('-').reverse().join('/'))
      : [];
    throw new ConflictException({
      code: 'SLOT_UNAVAILABLE',
      message: recurring
        ? `Khung giờ ${recurring.from}–${recurring.to} đã được đặt hoặc giữ chỗ vào ngày ${dates.join(', ')}. Vui lòng chọn lại lịch.`
        : 'Khung giờ vừa được đặt hoặc giữ chỗ. Vui lòng chọn lại lịch trống.',
    });
  }

  async availability(courtId: number, date: string) {
    const calendar = calendarDate(date),
      now = this.clock.now();
    const court = await this.prisma.san.findUnique({
      where: { maSan: courtId },
    });
    if (!court) throw new NotFoundException('Không tìm thấy sân.');
    const [rules, occupied] = await Promise.all([
      this.prisma.bangGia.findMany({
        where: {
          maSan: courtId,
          OR: [
            { ngayCuThe: calendar },
            { ngayCuThe: null, thuTrongTuan: calendar.getUTCDay() },
          ],
        },
      }),
      this.prisma.chiTietDatSan.findMany({
        where: {
          maSan: courtId,
          trangThai: 'ACTIVE',
          batDau: {
            lt: localInstant(date, clockMinutes(COURT_HOURS.closesAt)),
          },
          ketThuc: {
            gt: localInstant(date, clockMinutes(COURT_HOURS.opensAt)),
          },
          donDat: this.blocking(now),
        },
        select: {
          batDau: true,
          ketThuc: true,
          donDat: { select: { trangThai: true } },
        },
      }),
    ]);
    const periods = resolvePrices(rules, calendar);
    const slots = [];
    for (
      let start = clockMinutes(COURT_HOURS.opensAt);
      start < clockMinutes(COURT_HOURS.closesAt);
      start += COURT_HOURS.blockMinutes
    ) {
      const end = start + COURT_HOURS.blockMinutes,
        startsAt = localInstant(date, start),
        endsAt = localInstant(date, end);
      const period = periods.find(
        (p) => clockMinutes(p.from) <= start && clockMinutes(p.to) >= end,
      );
      const conflict = occupied.find((o) =>
        overlaps(
          { start: startsAt, end: endsAt },
          { start: o.batDau, end: o.ketThuc },
        ),
      );
      const state =
        court.trangThai !== 'ACTIVE'
          ? 'UNAVAILABLE'
          : startsAt <= now
            ? 'PAST'
            : !period?.hourlyRate
              ? 'NO_PRICE'
              : conflict
                ? conflict.donDat.trangThai === 'CONFIRMED'
                  ? 'BOOKED'
                  : 'HELD'
                : 'AVAILABLE';
      slots.push({
        from: clockText(start),
        to: clockText(end),
        state,
        hourlyRate: period?.hourlyRate ?? null,
        amount: period?.blockPrice ?? null,
      });
    }
    return {
      courtId,
      date,
      courtStatus: court.trangThai,
      ...COURT_HOURS,
      timeZone: BOOKING_TIME_ZONE,
      serverNow: now.toISOString(),
      slots,
    };
  }

  async venueAvailability(id: number, date: string) {
    calendarDate(date);
    const venue = await this.prisma.cumSan.findUnique({
      where: { maCumSan: id },
      include: { danhSachSan: { orderBy: { maSan: 'asc' } } },
    });
    if (!venue) throw new NotFoundException('Không tìm thấy cụm sân.');
    const courts = await Promise.all(
      venue.danhSachSan.map(async (court) => ({
        id: court.maSan,
        name: court.tenSan,
        status: court.trangThai,
        slots: (await this.availability(court.maSan, date)).slots,
      })),
    );
    return {
      venueId: id,
      date,
      ...COURT_HOURS,
      timeZone: BOOKING_TIME_ZONE,
      serverNow: this.clock.now().toISOString(),
      courts,
    };
  }

  async quote(dto: QuoteBookingDto) {
    const now = this.clock.now(),
      result = await this.selection(this.prisma, dto, now);
    const recurring = dto.recurringDays
      ? {
          courtId: result.slots[0].courtId,
          date: result.blocks[0].date,
          from: result.blocks[0].from,
          to: result.blocks.at(-1)!.to,
          recurringDays: dto.recurringDays,
        }
      : undefined;
    await this.checkAvailable(this.prisma, result.blocks, now, recurring);
    return {
      slots: result.slots,
      totalMinutes: result.blocks.length * COURT_HOURS.blockMinutes,
      courtCount: result.courtCount,
      courtId: dto.courtId,
      courtName: result.court.tenSan,
      venueId: result.court.maCumSan,
      venueName: result.court.cumSan.tenCumSan,
      date: dto.date,
      from: dto.from,
      to: dto.to,
      total: result.total.toFixed(2),
      ...(recurring
        ? {
            recurring,
            originalTotal: result.blocks
              .reduce(
                (sum, block) => sum.add(block.originalAmount),
                new Prisma.Decimal(0),
              )
              .toFixed(2),
          }
        : {}),
      quoteHash: result.quoteHash,
      holdSeconds: HOLD_SECONDS,
      blocks: result.blocks.map((b) => ({
        courtId: b.courtId,
        courtName: b.courtName,
        date: b.date,
        from: b.from,
        to: b.to,
        hourlyRate: b.rate.toFixed(2),
        amount: b.amount.toFixed(2),
      })),
    };
  }

  async create(dto: CreateBookingDto, actor: BookingActor) {
    const slots = normalizeSelection(dto);
    const courtIds = [...new Set(slots.map((slot) => slot.courtId))].sort(
      (a, b) => a - b,
    );
    const key = this.key(dto, actor),
      hash = this.requestHash(dto, slots);
    let order: Booking;
    try {
      order = await this.prisma.$transaction(
        async (tx) => {
          // All writers of court occupancy must acquire this row lock first.
          // ReadCommitted makes the overlap query see the preceding lock owner's commit.
          await tx.$queryRaw`SELECT maSan FROM san WHERE maSan IN (${Prisma.join(courtIds)}) ORDER BY maSan FOR UPDATE`;
          const previous = await tx.donDat.findUnique({
            where: { khoaYeuCauHash: key },
            include: detailsInclude,
          });
          if (previous) return this.sameRequest(previous, hash);
          const now = this.clock.now(),
            result = await this.selection(tx, dto, now, slots);
          if (dto.quoteHash !== result.quoteHash)
            throw new ConflictException({
              code: 'PRICE_CHANGED',
              message:
                'Bảng giá đã thay đổi. Vui lòng xem lại tiền trước khi giữ chỗ.',
            });
          const first = result.blocks[0],
            last = result.blocks.at(-1)!;
          const recurring = dto.recurringDays
            ? { from: first.from, to: last.to }
            : undefined;
          await this.checkAvailable(tx, result.blocks, now, recurring);
          return tx.donDat.create({
            data: {
              maTaiKhoan: actor.user?.id ?? null,
              loaiDon: recurring ? 'RECURRING' : 'CASUAL',
              tenLienHe: dto.contactName,
              soDienThoaiLienHe: dto.contactPhone,
              emailLienHe: dto.contactEmail ?? actor.user?.email ?? null,
              tongTien: result.total,
              hanGiuCho: new Date(now.getTime() + HOLD_SECONDS * 1000),
              ngayTao: now,
              ngayCapNhat: now,
              khoaYeuCauHash: key,
              noiDungYeuCauHash: hash,
              maTraCuuHash: actor.user
                ? null
                : this.digest(this.guestToken(key)),
              ...(recurring
                ? {
                    lichDatCoDinh: {
                      create: {
                        ngayBatDau: calendarDate(first.date),
                        ngayKetThuc: calendarDate(last.date),
                        gioBatDau: new Date(`1970-01-01T${recurring.from}:00Z`),
                        gioKetThuc: new Date(`1970-01-01T${recurring.to}:00Z`),
                        cacThu: [0, 1, 2, 3, 4, 5, 6],
                      },
                    },
                  }
                : {}),
              chiTietDatSan: {
                create: result.blocks.map((b) => ({
                  maSan: b.courtId,
                  batDau: b.startsAt,
                  ketThuc: b.endsAt,
                  donGiaGio: b.rate,
                  tyLeGiam: result.discountRate,
                  thanhTien: b.amount,
                })),
              },
            },
            include: detailsInclude,
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          maxWait: 10000,
          timeout: 15000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const previous = await this.prisma.donDat.findUnique({
          where: { khoaYeuCauHash: key },
          include: detailsInclude,
        });
        if (!previous)
          throw new ConflictException(
            'Lượt đặt vừa thay đổi. Vui lòng kiểm tra đơn và thử lại.',
          );
        order = this.sameRequest(previous, hash);
      } else if (error instanceof HttpException) throw error;
      else {
        this.logger.error('Không thể hoàn tất transaction tạo đơn đặt.');
        throw new ServiceUnavailableException(
          'Chưa thể giữ chỗ. Hãy thử lại cùng yêu cầu để kiểm tra kết quả.',
        );
      }
    }
    return {
      ...(await this.receipt(order)),
      ...(order.maTaiKhoan === null
        ? { guestAccessToken: this.guestToken(key) }
        : {}),
    };
  }

  private async receipt(order: Booking) {
    if (
      order.trangThai === 'PENDING_PAYMENT' &&
      order.hanGiuCho <= this.clock.now()
    )
      order = await this.expireOrder(
        order.maDon,
        order.chiTietDatSan.map((b) => b.maSan),
      );
    const now = this.clock.now();
    const status = order.trangThai;
    const uncertainPayment = order.thanhToan.some(
      (p) =>
        p.trangThai === 'SUCCEEDED' ||
        p.trangThaiXuLy === 'NEEDS_REVIEW' ||
        (p.trangThai === 'PENDING' && p.hanThanhToan > now),
    );
    if (status === 'PENDING_PAYMENT')
      await this.holds.deadline(order.maDon, order.hanGiuCho);
    else await this.holds.forget(order.maDon);
    const first = order.chiTietDatSan[0],
      last = order.chiTietDatSan.at(-1);
    if (!first || !last)
      throw new ServiceUnavailableException(
        'Đơn chưa có chi tiết đặt sân hợp lệ.',
      );
    return {
      id: order.maDon,
      type: order.loaiDon,
      status,
      total: order.tongTien.toFixed(2),
      isGuest: order.maTaiKhoan === null,
      paymentEnabled: this.paymentSettings.enabled,
      canPay:
        this.paymentSettings.enabled &&
        status === 'PENDING_PAYMENT' &&
        order.hanGiuCho > now &&
        order.chiTietDatSan.every(
          (b) =>
            b.batDau > now &&
            b.trangThai === 'ACTIVE' &&
            b.san.trangThai === 'ACTIVE',
        ) &&
        !order.thanhToan.some(
          (p) =>
            p.trangThai === 'SUCCEEDED' || p.trangThaiXuLy === 'NEEDS_REVIEW',
        ),
      canRelease: status === 'PENDING_PAYMENT' && !uncertainPayment,
      canRequestCancellation:
        order.maTaiKhoan !== null &&
        !order.yeuCauHuy.length &&
        canCancelOrder(status, order.chiTietDatSan, now),
      cancellation: cancellationView(order.yeuCauHuy[0]),
      payments: order.thanhToan.map((p) => ({
        reference: p.maYeuCau,
        provider: p.congThanhToan,
        status: p.trangThai,
        processingStatus: p.trangThaiXuLy,
        amount: p.soTien.toFixed(2),
        responseCode: p.maPhanHoiCong,
        gatewayStatus: p.trangThaiGiaoDichCong,
        gatewayTransaction: p.maGiaoDichCong,
        paidAt: p.thoiDiem?.toISOString() ?? null,
        expiresAt: p.hanThanhToan.toISOString(),
        createdAt: p.ngayTao.toISOString(),
        reviewReason: p.lyDoCanKiemTra,
      })),
      courtCount: new Set(order.chiTietDatSan.map((block) => block.maSan)).size,
      totalMinutes: order.chiTietDatSan.reduce(
        (sum, block) =>
          sum + (block.ketThuc.getTime() - block.batDau.getTime()) / 60000,
        0,
      ),
      contact: {
        name: order.tenLienHe,
        phone: order.soDienThoaiLienHe,
        email: order.emailLienHe,
      },
      court: { id: first.maSan, name: first.san.tenSan },
      venue: {
        id: first.san.maCumSan,
        name: first.san.cumSan.tenCumSan,
        address: first.san.cumSan.diaChi,
      },
      startsAt: first.batDau.toISOString(),
      endsAt: last.ketThuc.toISOString(),
      holdExpiresAt: order.hanGiuCho.toISOString(),
      createdAt: order.ngayTao.toISOString(),
      serverNow: now.toISOString(),
      timeZone: BOOKING_TIME_ZONE,
      blocks: order.chiTietDatSan.map((b) => ({
        courtId: b.maSan,
        courtName: b.san.tenSan,
        startsAt: b.batDau.toISOString(),
        endsAt: b.ketThuc.toISOString(),
        hourlyRate: b.donGiaGio.toFixed(2),
        discountRate: b.tyLeGiam.toFixed(4),
        amount: b.thanhTien.toFixed(2),
      })),
    };
  }

  async authorizedOrder(id: number, actor: BookingActor, token?: string) {
    const order = await this.prisma.donDat.findUnique({
      where: { maDon: id },
      include: detailsInclude,
    });
    if (!order) this.hidden();
    this.authorize(order, actor, token);
    return order;
  }

  async detail(id: number, actor: BookingActor, token?: string) {
    return this.receipt(await this.authorizedOrder(id, actor, token));
  }

  async requestCancellation(id: number, userId: number, reason: string) {
    const where = { maDon: id, maTaiKhoan: userId };
    const order = await this.prisma.donDat.findFirst({
      where,
      select: { chiTietDatSan: { select: { maSan: true } } },
    });
    if (!order) this.hidden();

    return this.prisma.$transaction(async (tx) => {
      await lockBooking(
        tx,
        id,
        order.chiTietDatSan.map((slot) => slot.maSan),
      );
      const current = await tx.donDat.findFirst({
        where,
        include: detailsInclude,
      });
      if (!current) this.hidden();
      if (current.yeuCauHuy.length)
        throw new ConflictException('Đơn này đã có yêu cầu hủy.');
      const now = this.clock.now();
      if (!canCancelOrder(current.trangThai, current.chiTietDatSan, now))
        throw new ConflictException(
          'Chỉ có thể yêu cầu hủy đơn đã xác nhận trước giờ chơi đầu tiên.',
        );
      const request = await tx.yeuCauHuy.create({
        data: { maDon: id, maNguoiYeuCau: userId, lyDo: reason, ngayTao: now },
        select: cancellationDetails.select,
      });
      return cancellationView(request);
    }, bookingTransactionOptions);
  }

  async release(id: number, actor: BookingActor, token?: string) {
    const original = await this.prisma.donDat.findUnique({
      where: { maDon: id },
      include: detailsInclude,
    });
    if (!original) this.hidden();
    this.authorize(original, actor, token);
    const courtIds = [
      ...new Set(original.chiTietDatSan.map((block) => block.maSan)),
    ].sort((a, b) => a - b);
    if (!courtIds.length)
      throw new BadRequestException('Đơn chưa có chi tiết sân.');
    const order = await this.prisma.$transaction(
      async (tx) => {
        await lockBooking(tx, id, courtIds);
        const current = await tx.donDat.findUniqueOrThrow({
          where: { maDon: id },
          include: detailsInclude,
        });
        this.authorize(current, actor, token);
        if (current.trangThai === 'RELEASED' || current.trangThai === 'EXPIRED')
          return current;
        if (current.trangThai !== 'PENDING_PAYMENT')
          throw new ConflictException(
            'Chỉ được bỏ giữ chỗ với đơn chưa thanh toán.',
          );
        const now = this.clock.now();
        if (
          current.hanGiuCho > now &&
          current.thanhToan.some(
            (p) =>
              p.trangThai === 'SUCCEEDED' ||
              p.trangThaiXuLy === 'NEEDS_REVIEW' ||
              (p.trangThai === 'PENDING' && p.hanThanhToan > now),
          )
        )
          throw new ConflictException(
            'Đang chờ kết quả thanh toán. Vui lòng kiểm tra kết quả hoặc chờ hết hạn giữ chỗ.',
          );
        if (current.hanGiuCho <= now)
          await tx.thanhToan.updateMany({
            where: { maDon: id, trangThai: 'PENDING' },
            data: { trangThai: 'EXPIRED', ngayCapNhat: now },
          });
        return tx.donDat.update({
          where: { maDon: id },
          data: {
            trangThai: current.hanGiuCho <= now ? 'EXPIRED' : 'RELEASED',
            ngayCapNhat: now,
          },
          include: detailsInclude,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 10000,
        timeout: 15000,
      },
    );
    return this.receipt(order);
  }

  async mine(userId: number, page: number) {
    await this.expireDue();
    const pageSize = 20;
    const [total, orders] = await this.prisma.$transaction([
      this.prisma.donDat.count({ where: { maTaiKhoan: userId } }),
      this.prisma.donDat.findMany({
        where: { maTaiKhoan: userId },
        include: detailsInclude,
        orderBy: { maDon: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      items: await Promise.all(orders.map((o) => this.receipt(o))),
    };
  }
}
