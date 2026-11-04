import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { COURT_HOURS, resolvePrices } from './pricing.js';

@Injectable()
export class VenuesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: string, page: number, pageSize: number) {
    const where = query ? { OR: [
      { tenCumSan: { contains: query } }, { diaChi: { contains: query } },
    ] } : {};
    const [total, venues] = await this.prisma.$transaction([
      this.prisma.cumSan.count({ where }),
      this.prisma.cumSan.findMany({
        where, orderBy: { maCumSan: 'asc' }, skip: (page - 1) * pageSize, take: pageSize,
        select: {
          maCumSan: true, tenCumSan: true, diaChi: true,
          danhSachSan: { select: { trangThai: true } },
        },
      }),
    ]);
    return {
      items: venues.map((venue) => ({
        id: venue.maCumSan, name: venue.tenCumSan, address: venue.diaChi,
        courtCount: venue.danhSachSan.length,
        activeCourtCount: venue.danhSachSan.filter((court) => court.trangThai === 'ACTIVE').length,
      })),
      total, page, pageSize, totalPages: Math.ceil(total / pageSize),
    };
  }

  async detail(id: number) {
    const venue = await this.prisma.cumSan.findUnique({
      where: { maCumSan: id },
      include: { danhSachSan: { orderBy: { maSan: 'asc' } } },
    });
    if (!venue) throw new NotFoundException('Không tìm thấy cụm sân.');
    return {
      id: venue.maCumSan, name: venue.tenCumSan, address: venue.diaChi,
      ...COURT_HOURS, timeZone: 'Asia/Ho_Chi_Minh',
      courts: venue.danhSachSan.map((court) => ({
        id: court.maSan, name: court.tenSan, status: court.trangThai,
        kinhDo: court.kinhDo?.toNumber() ?? null,
        viDo: court.viDo?.toNumber() ?? null,
      })),
    };
  }

  async prices(id: number, date: Date) {
    const court = await this.prisma.san.findUnique({ where: { maSan: id }, select: { maSan: true } });
    if (!court) throw new NotFoundException('Không tìm thấy sân.');
    const rules = await this.prisma.bangGia.findMany({
      where: { maSan: id, OR: [
        { ngayCuThe: date }, { ngayCuThe: null, thuTrongTuan: date.getUTCDay() },
      ] },
    });
    return {
      courtId: id, date: date.toISOString().slice(0, 10), weekday: date.getUTCDay(),
      ...COURT_HOURS, timeZone: 'Asia/Ho_Chi_Minh', periods: resolvePrices(rules, date),
    };
  }
}
