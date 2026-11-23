import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { COURT_HOURS, resolvePrices } from './pricing.js';
import type { MapBounds } from './map-bounds.js';

@Injectable()
export class VenuesService {
  constructor(private readonly prisma: PrismaService) {}

  async map(query: string, bounds?: MapBounds) {
    const limit = 200;
    const where = {
      congKhai: true,
      kinhDo: {
        not: null,
        gte: bounds?.west ?? -180,
        lte: bounds?.east ?? 180,
      },
      viDo: {
        not: null,
        gte: Math.max(-85.05112878, bounds?.south ?? -85.05112878),
        lte: Math.min(85.05112878, bounds?.north ?? 85.05112878),
      },
      ...(query
        ? {
            OR: [
              { tenCumSan: { contains: query } },
              { diaChi: { contains: query } },
            ],
          }
        : {}),
    };
    const [total, venues] = await this.prisma.$transaction([
      this.prisma.cumSan.count({ where }),
      this.prisma.cumSan.findMany({
        where,
        orderBy: { maCumSan: 'asc' },
        take: limit,
        select: {
          maCumSan: true,
          tenCumSan: true,
          diaChi: true,
          kinhDo: true,
          viDo: true,
          danhSachSan: { select: { trangThai: true } },
        },
      }),
    ]);
    return {
      items: venues.map((venue) => ({
        id: venue.maCumSan,
        name: venue.tenCumSan,
        address: venue.diaChi,
        kinhDo: venue.kinhDo!.toNumber(),
        viDo: venue.viDo!.toNumber(),
        courtCount: venue.danhSachSan.length,
        activeCourtCount: venue.danhSachSan.filter(
          (court) => court.trangThai === 'ACTIVE',
        ).length,
        ...COURT_HOURS,
        timeZone: 'Asia/Ho_Chi_Minh',
      })),
      total,
      limit,
      truncated: total > venues.length,
    };
  }

  async list(query: string, page: number, pageSize: number) {
    const where = {
      congKhai: true,
      ...(query
        ? {
            OR: [
              { tenCumSan: { contains: query } },
              { diaChi: { contains: query } },
            ],
          }
        : {}),
    };
    const [total, venues] = await this.prisma.$transaction([
      this.prisma.cumSan.count({ where }),
      this.prisma.cumSan.findMany({
        where,
        orderBy: { maCumSan: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          maCumSan: true,
          tenCumSan: true,
          diaChi: true,
          anh: { orderBy: { maAnh: 'asc' }, take: 1, select: { duongDan: true } },
          danhSachSan: { select: { trangThai: true } },
        },
      }),
    ]);
    return {
      items: venues.map((venue) => ({
        id: venue.maCumSan,
        name: venue.tenCumSan,
        address: venue.diaChi,
        coverImageUrl: venue.anh[0]?.duongDan ?? null,
        courtCount: venue.danhSachSan.length,
        activeCourtCount: venue.danhSachSan.filter(
          (court) => court.trangThai === 'ACTIVE',
        ).length,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async detail(id: number, includeUnpublished = false) {
    const venue = await this.prisma.cumSan.findUnique({
      where: { maCumSan: id },
      include: {
        danhSachSan: { orderBy: { maSan: 'asc' } },
        anh: { orderBy: { maAnh: 'asc' } },
      },
    });
    if (!venue || (!includeUnpublished && !venue.congKhai))
      throw new NotFoundException('Không tìm thấy cụm sân.');
    return {
      id: venue.maCumSan,
      name: venue.tenCumSan,
      address: venue.diaChi,
      kinhDo: venue.kinhDo?.toNumber() ?? null,
      viDo: venue.viDo?.toNumber() ?? null,
      phone: venue.soDienThoaiLienHe,
      published: venue.congKhai,
      images: venue.anh.map((image) => ({
        id: image.maAnh,
        url: image.duongDan,
      })),
      ...COURT_HOURS,
      timeZone: 'Asia/Ho_Chi_Minh',
      courts: venue.danhSachSan.map((court) => ({
        id: court.maSan,
        name: court.tenSan,
        status: court.trangThai,
      })),
    };
  }

  async prices(id: number, date: Date) {
    const court = await this.prisma.san.findUnique({
      where: { maSan: id },
      select: { maSan: true },
    });
    if (!court) throw new NotFoundException('Không tìm thấy sân.');
    const rules = await this.prisma.bangGia.findMany({
      where: {
        maSan: id,
        OR: [
          { ngayCuThe: date },
          { ngayCuThe: null, thuTrongTuan: date.getUTCDay() },
        ],
      },
    });
    return {
      courtId: id,
      date: date.toISOString().slice(0, 10),
      weekday: date.getUTCDay(),
      ...COURT_HOURS,
      timeZone: 'Asia/Ho_Chi_Minh',
      periods: resolvePrices(rules, date),
    };
  }
}
