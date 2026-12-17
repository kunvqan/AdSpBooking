import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { COURT_HOURS, resolvePrices } from './pricing.js';
import type { MapBounds } from './map-bounds.js';

function normalizeProvince(raw: string): string {
  const cleaned = raw.trim();
  if (
    /^(?:TP\.?\s*HCM|TPHCM|(?:Thành phố|TP\.?)\s*Hồ Chí Minh|Hồ Chí Minh)$/i.test(
      cleaned,
    )
  ) {
    return 'TP. Hồ Chí Minh';
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Hà Nội|Hà Nội)$/i.test(cleaned)) {
    return 'TP. Hà Nội';
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Đà Nẵng|Đà Nẵng)$/i.test(cleaned)) {
    return 'TP. Đà Nẵng';
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Cần Thơ|Cần Thơ)$/i.test(cleaned)) {
    return 'TP. Cần Thơ';
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Hải Phòng|Hải Phòng)$/i.test(cleaned)) {
    return 'TP. Hải Phòng';
  }
  if (/^(?:(?:Thành phố|TP\.?)\s*Huế|Huế)$/i.test(cleaned)) {
    return 'TP. Huế';
  }
  return cleaned.replace(/^Thành phố\s+/i, 'TP. ').replace(/^TP\s+/i, 'TP. ');
}

function parseAddressLocation(address: string): {
  province: string;
  ward: string;
} {
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(
      (part) =>
        Boolean(part) &&
        !/^\d{4,6}$/.test(part) &&
        !/^(?:việt nam|vietnam)$/i.test(part),
    );

  let province = '';
  let district = '';
  let ward = '';

  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    if (
      !province &&
      !/^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part) &&
      (/^(?:Tỉnh|TP\.?|Thành phố)\s+/i.test(part) ||
        /^(?:TP\.?\s*HCM|TPHCM|Hồ Chí Minh|Hà Nội|Đà Nẵng|Cần Thơ|Hải Phòng|Huế)$/i.test(
          part,
        ))
    ) {
      province = normalizeProvince(part);
      continue;
    }
    if (
      !district &&
      (/^(?:Q\.|Quận|H\.|Huyện|TX\.|Thị xã)\s+/i.test(part) ||
        /^(?:TP\.?|Thành phố)\s*Thủ Đức$/i.test(part))
    ) {
      district = part
        .replace(/^Quận\s+/i, 'Q. ')
        .replace(/^Thành phố\s+/i, 'TP. ');
      continue;
    }
    if (!ward && /^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn)\s+/i.test(part)) {
      ward = part
        .replace(/^P\.\s*/i, 'Phường ')
        .replace(/^X\.\s*/i, 'Xã ')
        .replace(/^TT\.\s*/i, 'Thị trấn ');
    }
  }

  if (!province && parts.length > 0) {
    const last = parts[parts.length - 1];
    if (
      !/^(?:P\.|Phường|X\.|Xã|TT\.|Thị trấn|Q\.|Quận|H\.|Huyện)\s+/i.test(last)
    ) {
      province = normalizeProvince(last);
    }
  }

  if (ward && /^Phường\s+\d+$/i.test(ward) && district) {
    ward = `${ward} (${district})`;
  }

  return { province, ward };
}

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

  async list(
    query: string,
    page: number,
    pageSize: number,
    province = '',
    ward = '',
  ) {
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
    const [allAddresses, candidates] = await this.prisma.$transaction([
      this.prisma.cumSan.findMany({
        where: { congKhai: true },
        select: { diaChi: true },
      }),
      this.prisma.cumSan.findMany({
        where,
        orderBy: { maCumSan: 'asc' },
        select: {
          maCumSan: true,
          tenCumSan: true,
          diaChi: true,
          anh: {
            orderBy: { maAnh: 'asc' },
            take: 1,
            select: { duongDan: true },
          },
          danhSachSan: { select: { trangThai: true } },
        },
      }),
    ]);

    const provinceMap = new Map<
      string,
      { count: number; wards: Map<string, number> }
    >();
    for (const row of allAddresses) {
      const parsed = parseAddressLocation(row.diaChi);
      if (!parsed.province) continue;
      let entry = provinceMap.get(parsed.province);
      if (!entry) {
        entry = { count: 0, wards: new Map() };
        provinceMap.set(parsed.province, entry);
      }
      entry.count++;
      if (parsed.ward) {
        entry.wards.set(parsed.ward, (entry.wards.get(parsed.ward) ?? 0) + 1);
      }
    }
    const locations = [...provinceMap.entries()]
      .map(([name, info]) => ({
        province: name,
        count: info.count,
        wards: [...info.wards.entries()]
          .map(([wardName, count]) => ({ name: wardName, count }))
          .sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true })),
      }))
      .sort((a, b) => a.province.localeCompare(b.province, 'vi'));

    const filtered =
      province || ward
        ? candidates.filter((venue) => {
            const parsed = parseAddressLocation(venue.diaChi);
            if (province && parsed.province !== province) return false;
            if (ward && parsed.ward !== ward) return false;
            return true;
          })
        : candidates;

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    const venues = filtered.slice(start, start + pageSize);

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
      locations,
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
