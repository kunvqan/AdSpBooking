import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  bookingTransactionOptions,
  lockCourts,
} from '../bookings/scheduling/booking-locks.js';
import { clockMinutes } from '../bookings/scheduling/booking-time.js';
import { Prisma, type BangGia, type San } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateCourtDto,
  SaveCourtPriceDto,
  UpdateCourtDto,
} from './court-management.dto.js';
import { calendarDate } from './params.js';
import { COURT_HOURS } from './pricing.js';
import { AvailabilityGateway } from '../realtime/realtime.module.js';

function courtView(court: San) {
  return { id: court.maSan, name: court.tenSan, status: court.trangThai };
}

function priceView(rule: BangGia) {
  return {
    id: rule.maBangGia,
    date: rule.ngayCuThe?.toISOString().slice(0, 10) ?? null,
    weekday: rule.thuTrongTuan,
    from: rule.gioBatDau.toISOString().slice(11, 16),
    to: rule.gioKetThuc.toISOString().slice(11, 16),
    hourlyRate: rule.donGiaGio.toFixed(2),
  };
}

@Injectable()
export class CourtManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availabilityEvents: AvailabilityGateway,
  ) {}

  private async requireOwner(
    db: Prisma.TransactionClient,
    venueId: number,
    ownerId: number,
  ) {
    const assignment = await db.taiKhoanCumSan.findFirst({
      where: {
        maCumSan: venueId,
        maTaiKhoan: ownerId,
        taiKhoan: { vaiTro: 'OWNER' },
      },
      select: { maCumSan: true },
    });
    if (!assignment)
      throw new ForbiddenException(
        'Bạn chưa được phân công quản lý cụm sân này.',
      );
  }

  private async requireCourt(
    db: Prisma.TransactionClient,
    venueId: number,
    courtId: number,
  ) {
    const court = await db.san.findUnique({
      where: { maSan: courtId, maCumSan: venueId },
    });
    if (!court)
      throw new NotFoundException('Không tìm thấy sân trong cụm này.');
    return court;
  }

  private async editCourt<T>(
    venueId: number,
    courtId: number,
    ownerId: number,
    edit: (tx: Prisma.TransactionClient, court: San) => Promise<T>,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.requireOwner(tx, venueId, ownerId);
      await this.requireCourt(tx, venueId, courtId);
      await lockCourts(tx, [courtId]);
      await this.requireOwner(tx, venueId, ownerId);
      return edit(tx, await this.requireCourt(tx, venueId, courtId));
    }, bookingTransactionOptions);
    this.availabilityEvents.notifyVenue(venueId);
    return result;
  }

  async create(venueId: number, ownerId: number, dto: CreateCourtDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.requireOwner(tx, venueId, ownerId);
      return courtView(
        await tx.san.create({
          data: { maCumSan: venueId, tenSan: dto.name, trangThai: 'ACTIVE' },
        }),
      );
    });
    this.availabilityEvents.notifyVenue(venueId);
    return result;
  }

  update(
    venueId: number,
    courtId: number,
    ownerId: number,
    dto: UpdateCourtDto,
  ) {
    return this.editCourt(venueId, courtId, ownerId, async (tx, court) => {
      if (dto.name === undefined && dto.status === undefined)
        throw new BadRequestException('Cần thay đổi tên hoặc trạng thái sân.');
      if (
        dto.status &&
        dto.status !== 'ACTIVE' &&
        dto.status !== court.trangThai
      ) {
        const now = new Date();
        const occupied = await tx.chiTietDatSan.findFirst({
          where: {
            maSan: courtId,
            trangThai: 'ACTIVE',
            ketThuc: { gt: now },
            donDat: {
              OR: [
                { trangThai: 'CONFIRMED' },
                { trangThai: 'PENDING_PAYMENT', hanGiuCho: { gt: now } },
              ],
            },
          },
          select: { maChiTiet: true },
        });
        if (occupied)
          throw new ConflictException(
            'Sân còn đơn đã xác nhận hoặc lượt giữ chỗ chưa hết hạn.',
          );
      }
      return courtView(
        await tx.san.update({
          where: { maSan: courtId },
          data: { tenSan: dto.name, trangThai: dto.status },
        }),
      );
    });
  }

  async prices(venueId: number, courtId: number, ownerId: number) {
    await this.requireOwner(this.prisma, venueId, ownerId);
    await this.requireCourt(this.prisma, venueId, courtId);
    const rules = await this.prisma.bangGia.findMany({
      where: { maSan: courtId },
      orderBy: [
        { ngayCuThe: 'asc' },
        { thuTrongTuan: 'asc' },
        { gioBatDau: 'asc' },
        { maBangGia: 'asc' },
      ],
    });
    return rules.map(priceView);
  }

  savePrice(
    venueId: number,
    courtId: number,
    ownerId: number,
    dto: SaveCourtPriceDto,
    priceId?: number,
  ) {
    return this.editCourt(venueId, courtId, ownerId, async (tx) => {
      if ((dto.date != null) === (dto.weekday != null))
        throw new BadRequestException(
          'Chọn một thứ trong tuần hoặc một ngày cụ thể.',
        );
      const from = clockMinutes(dto.from);
      const to = clockMinutes(dto.to);
      if (
        from < clockMinutes(COURT_HOURS.opensAt) ||
        to > clockMinutes(COURT_HOURS.closesAt) ||
        from >= to
      )
        throw new BadRequestException(
          'Chọn khung giờ hợp lệ trong khoảng 06:00–23:00.',
        );
      const data = {
        maSan: courtId,
        ngayCuThe: dto.date == null ? null : calendarDate(dto.date),
        thuTrongTuan: dto.weekday ?? null,
        gioBatDau: new Date(`1970-01-01T${dto.from}:00Z`),
        gioKetThuc: new Date(`1970-01-01T${dto.to}:00Z`),
        donGiaGio: new Prisma.Decimal(dto.hourlyRate),
      };
      if (
        priceId !== undefined &&
        !(await tx.bangGia.findUnique({
          where: { maBangGia: priceId, maSan: courtId },
          select: { maBangGia: true },
        }))
      )
        throw new NotFoundException('Không tìm thấy quy tắc giá của sân này.');
      const overlap = await tx.bangGia.findFirst({
        where: {
          maSan: courtId,
          ngayCuThe: data.ngayCuThe,
          ...(data.ngayCuThe === null
            ? { thuTrongTuan: data.thuTrongTuan }
            : {}),
          ...(priceId === undefined ? {} : { maBangGia: { not: priceId } }),
          gioBatDau: { lt: data.gioKetThuc },
          gioKetThuc: { gt: data.gioBatDau },
        },
        select: { maBangGia: true },
      });
      if (overlap)
        throw new ConflictException(
          'Khung giờ chồng lên một quy tắc giá của cùng thứ hoặc ngày.',
        );
      return priceView(
        priceId === undefined
          ? await tx.bangGia.create({ data })
          : await tx.bangGia.update({
              where: { maBangGia: priceId, maSan: courtId },
              data,
            }),
      );
    });
  }

  deletePrice(
    venueId: number,
    courtId: number,
    ownerId: number,
    priceId: number,
  ) {
    return this.editCourt(venueId, courtId, ownerId, async (tx) => {
      const deleted = await tx.bangGia.deleteMany({
        where: { maBangGia: priceId, maSan: courtId },
      });
      if (!deleted.count)
        throw new NotFoundException('Không tìm thấy quy tắc giá của sân này.');
      return { id: priceId };
    });
  }
}
