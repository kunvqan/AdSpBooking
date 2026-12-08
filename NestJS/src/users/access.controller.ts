import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../auth/guards/auth.guards.js';
import { Prisma, VaiTro } from '../generated/prisma/client.js';
import { calendarDate, positiveInteger, searchText } from '../venues/params.js';
import { AccessService } from './access.service.js';
import {
  AdminUpdateProfileDto,
  DeleteAccountDto,
  UpdateAccountStatusDto,
  UpdateAccessDto,
} from './access.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('admin/users')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.ADMIN)
export class AdminUsersController {
  constructor(private readonly access: AccessService) {}
  @Get() list(
    @Query('q') q: unknown,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
    @Query('status') status: unknown,
    @Query('role') role: unknown,
  ) {
    return this.access.users(
      searchText(q),
      positiveInteger(page, 'Trang', 1, 1000000),
      positiveInteger(pageSize, 'Số kết quả', 10, 50),
      status,
      role,
    );
  }
  @Get(':id') detail(@Param('id') id: string, @Req() req: Request) {
    return this.access.detail(
      positiveInteger(id, 'Mã tài khoản'),
      req.currentUser!,
    );
  }
  @Patch(':id/profile') profile(
    @Param('id') id: string,
    @Body() dto: AdminUpdateProfileDto,
    @Req() req: Request,
  ) {
    return this.access.updateProfile(
      positiveInteger(id, 'Mã tài khoản'),
      dto,
      req.currentUser!,
    );
  }
  @Patch(':id/status') status(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @Req() req: Request,
  ) {
    return this.access.updateStatus(
      positiveInteger(id, 'Mã tài khoản'),
      dto,
      req.currentUser!,
    );
  }
  @Delete(':id') remove(
    @Param('id') id: string,
    @Body() dto: DeleteAccountDto,
    @Req() req: Request,
  ) {
    return this.access.remove(
      positiveInteger(id, 'Mã tài khoản'),
      dto,
      req.currentUser!,
    );
  }
  @Patch(':id/access') update(
    @Param('id') id: string,
    @Body() dto: UpdateAccessDto,
    @Req() req: Request,
  ) {
    return this.access.update(
      positiveInteger(id, 'Mã tài khoản'),
      dto,
      req.currentUser!,
    );
  }
}

@Controller('management/venues')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.ADMIN, VaiTro.OWNER, VaiTro.STAFF)
export class ManagementController {
  constructor(private readonly access: AccessService) {}
  @Get() list(@Req() req: Request) {
    return this.access.managedVenues(req.currentUser!);
  }
  @Get(':id') detail(@Param('id') id: string, @Req() req: Request) {
    return this.access.managedVenue(
      positiveInteger(id, 'Mã cụm sân'),
      req.currentUser!,
    );
  }
}

const localDay = (date: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

@Controller('management/venues/:id/reports')
@UseGuards(AuthGuard, RolesGuard)
@Roles('OWNER', 'ADMIN')
export class VenueReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async report(
    @Param('id') rawId: string,
    @Query('from') rawFrom: unknown,
    @Query('to') rawTo: unknown,
    @Req() req: Request,
  ) {
    const id = positiveInteger(rawId, 'Mã cụm sân');
    const actor = req.currentUser!;
    const venue = await this.prisma.cumSan.findFirst({
      where: {
        maCumSan: id,
        ...(actor.role === 'ADMIN'
          ? {}
          : {
              phanCong: {
                some: { maTaiKhoan: actor.id, taiKhoan: { vaiTro: 'OWNER' } },
              },
            }),
      },
      select: { tenCumSan: true },
    });
    if (!venue)
      throw new ForbiddenException(
        'Bạn không có quyền xem báo cáo của cụm sân này.',
      );
    const today = localDay(new Date());
    if (
      (rawFrom !== undefined && typeof rawFrom !== 'string') ||
      (rawTo !== undefined && typeof rawTo !== 'string')
    )
      throw new BadRequestException('Khoảng ngày không hợp lệ.');
    const from =
      rawFrom === undefined ? today.slice(0, 7) + '-01' : (rawFrom as string);
    const to = rawTo === undefined ? today : (rawTo as string);
    calendarDate(from);
    calendarDate(to);
    const start = new Date(from + 'T00:00:00+07:00');
    const end = new Date(new Date(to + 'T00:00:00+07:00').getTime() + 86400000);
    if (end <= start || end.getTime() - start.getTime() > 366 * 86400000)
      throw new BadRequestException('Chọn khoảng từ 1 đến 366 ngày.');
    const scope = {
      chiTietDatSan: {
        some: { san: { maCumSan: id } },
        every: { san: { maCumSan: id } },
      },
    };
    const [payments, orders, slots] = await this.prisma.$transaction([
      this.prisma.thanhToan.findMany({
        where: {
          trangThai: 'SUCCEEDED',
          thoiDiem: { gte: start, lt: end },
          donDat: scope,
        },
        select: { soTien: true, thoiDiem: true, trangThaiXuLy: true },
      }),
      this.prisma.donDat.findMany({
        where: { ...scope, ngayTao: { gte: start, lt: end } },
        orderBy: { ngayTao: 'desc' },
        select: {
          maDon: true,
          loaiDon: true,
          tenLienHe: true,
          soDienThoaiLienHe: true,
          emailLienHe: true,
          tongTien: true,
          ngayTao: true,
          trangThai: true,
          hanGiuCho: true,
          chiTietDatSan: {
            orderBy: { batDau: 'asc' },
            select: {
              batDau: true,
              ketThuc: true,
              trangThai: true,
              san: { select: { tenSan: true } },
            },
          },
          thanhToan: {
            where: { trangThai: 'SUCCEEDED' },
            orderBy: { thoiDiem: 'desc' },
            take: 1,
            select: {
              soTien: true,
              thoiDiem: true,
              trangThaiXuLy: true,
            },
          },
        },
      }),
      this.prisma.chiTietDatSan.findMany({
        where: {
          san: { maCumSan: id },
          trangThai: 'ACTIVE',
          batDau: { gte: start, lt: end },
          donDat: { trangThai: 'CONFIRMED', ...scope },
        },
        select: { batDau: true, ketThuc: true },
      }),
    ]);
    const daily = new Map<
      string,
      {
        date: string;
        receivedAmount: Prisma.Decimal;
        reviewAmount: Prisma.Decimal;
        orderCount: number;
        bookedMinutes: number;
      }
    >();
    for (
      let cursor = start.getTime();
      cursor < end.getTime();
      cursor += 86400000
    ) {
      const date = localDay(new Date(cursor));
      daily.set(date, {
        date,
        receivedAmount: new Prisma.Decimal(0),
        reviewAmount: new Prisma.Decimal(0),
        orderCount: 0,
        bookedMinutes: 0,
      });
    }
    for (const payment of payments) {
      const row = daily.get(localDay(payment.thoiDiem!))!;
      row.receivedAmount = row.receivedAmount.plus(payment.soTien);
      if (payment.trangThaiXuLy === 'NEEDS_REVIEW')
        row.reviewAmount = row.reviewAmount.plus(payment.soTien);
    }
    const statuses: Record<string, number> = {
      PENDING_PAYMENT: 0,
      CONFIRMED: 0,
      EXPIRED: 0,
      RELEASED: 0,
      CANCELLED: 0,
    };
    const now = new Date();
    for (const order of orders) {
      daily.get(localDay(order.ngayTao))!.orderCount++;
      const status =
        order.trangThai === 'PENDING_PAYMENT' && order.hanGiuCho <= now
          ? 'EXPIRED'
          : order.trangThai;
      statuses[status]++;
    }
    for (const slot of slots)
      daily.get(localDay(slot.batDau))!.bookedMinutes +=
        (slot.ketThuc.getTime() - slot.batDau.getTime()) / 60000;
    const rows = [...daily.values()];
    return {
      venue: { id, name: venue.tenCumSan },
      range: { from, to, timeZone: 'Asia/Ho_Chi_Minh' },
      summary: {
        receivedAmount: rows
          .reduce((n, row) => n.plus(row.receivedAmount), new Prisma.Decimal(0))
          .toFixed(2),
        reviewAmount: rows
          .reduce((n, row) => n.plus(row.reviewAmount), new Prisma.Decimal(0))
          .toFixed(2),
        orderCount: orders.length,
        bookedMinutes: rows.reduce((n, row) => n + row.bookedMinutes, 0),
      },
      statuses,
      daily: rows.map((row) => ({
        ...row,
        receivedAmount: row.receivedAmount.toFixed(2),
        reviewAmount: row.reviewAmount.toFixed(2),
      })),
      orders: orders.map((order) => {
        const status =
          order.trangThai === 'PENDING_PAYMENT' && order.hanGiuCho <= now
            ? 'EXPIRED'
            : order.trangThai;
        const paid = order.thanhToan[0] ?? null;
        const activeSlots = order.chiTietDatSan.filter(
          (slot) => slot.trangThai === 'ACTIVE',
        );
        const displaySlots = activeSlots.length
          ? activeSlots
          : order.chiTietDatSan;
        const courts = [...new Set(displaySlots.map((slot) => slot.san.tenSan))];
        const firstSlot = displaySlots[0] ?? null;
        const totalMinutes = displaySlots.reduce(
          (sum, slot) =>
            sum + (slot.ketThuc.getTime() - slot.batDau.getTime()) / 60000,
          0,
        );
        return {
          id: order.maDon,
          type: order.loaiDon,
          status,
          customerName: order.tenLienHe,
          customerPhone: order.soDienThoaiLienHe,
          customerEmail: order.emailLienHe,
          totalAmount: order.tongTien.toFixed(2),
          paidAmount: paid ? paid.soTien.toFixed(2) : null,
          paidAt: paid?.thoiDiem?.toISOString() ?? null,
          paymentNeedsReview: paid?.trangThaiXuLy === 'NEEDS_REVIEW',
          createdAt: order.ngayTao.toISOString(),
          courts,
          slotCount: displaySlots.length,
          totalMinutes,
          firstSlotStart: firstSlot?.batDau.toISOString() ?? null,
          firstSlotEnd: firstSlot?.ketThuc.toISOString() ?? null,
        };
      }),
    };
  }
}
