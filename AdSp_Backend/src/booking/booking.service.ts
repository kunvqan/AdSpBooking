import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Actor } from '../auth/auth.service.js';

const BLOCK_MS = 30 * 60_000;
const HOLD_MS = 10 * 60_000;
const clock = (value: Date) => value.getUTCHours() * 60 + value.getUTCMinutes();
const time = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
type Db = Prisma.TransactionClient;

function dateValue(value: unknown): { label: string; start: Date; sqlDate: Date; weekday: number } {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Ngày không hợp lệ');
  const sqlDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(sqlDate.getTime()) || sqlDate.toISOString().slice(0, 10) !== value) throw new BadRequestException('Ngày không hợp lệ');
  const start = new Date(`${value}T00:00:00+07:00`);
  const today = new Date();
  if (start.getTime() < today.getTime() - 86400_000 || start.getTime() > today.getTime() + 90 * 86400_000) throw new BadRequestException('Ngày đặt phải trong 90 ngày tới');
  return { label: value, start, sqlDate, weekday: sqlDate.getUTCDay() };
}

function requestValue(body: Record<string, unknown>) {
  const venueId = Number(body.maCumSan);
  const courtId = Number(body.maSan);
  const day = dateValue(body.date);
  const start = typeof body.start === 'string' && /^([01]\d|2[0-3]):(00|30)$/.test(body.start) ? Number(body.start.slice(0, 2)) * 60 + Number(body.start.slice(3)) : NaN;
  const duration = Number(body.durationMinutes);
  if (!Number.isSafeInteger(venueId) || venueId < 1 || !Number.isSafeInteger(courtId) || courtId < 1 || !Number.isInteger(start) || !Number.isInteger(duration) || duration < 30 || duration > 720 || duration % 30 !== 0 || start + duration > 1440) {
    throw new BadRequestException('Sân hoặc thời lượng không hợp lệ');
  }
  return { venueId, courtId, day, start, duration };
}

@Injectable()
export class BookingService {
  constructor(private readonly db: PrismaService) {}

  private async venue(db: Db, venueId: number) {
    const venue = await db.cumSan.findFirst({ where: { maCumSan: venueId, congKhai: true, daDuyetLuc: { not: null } }, select: { maCumSan: true, tenCumSan: true, diaChi: true } });
    if (!venue) throw new NotFoundException('Không tìm thấy cơ sở đang nhận đặt lịch');
    return venue;
  }

  private async blocks(db: Db, venueId: number, courtId: number, day: ReturnType<typeof dateValue>) {
    const court = await db.san.findFirst({ where: { maSan: courtId, maCumSan: venueId, trangThai: 'HOAT_DONG' }, select: { maSan: true, tenSan: true } });
    if (!court) throw new NotFoundException('Không tìm thấy sân đang hoạt động');
    const hours = await db.gioHoatDong.findUnique({ where: { maCumSan_thuTrongTuan: { maCumSan: venueId, thuTrongTuan: day.weekday } } });
    if (!hours) return { ...court, blocks: [] as { start: string; end: string; status: string; price: number | null }[] };
    const endDay = new Date(day.start.getTime() + 86400_000);
    const [prices, slots, maintenance] = await Promise.all([
      db.bangGia.findMany({ where: { maSan: courtId, OR: [{ thuTrongTuan: day.weekday }, { ngayCuThe: day.sqlDate }] } }),
      db.slotSan.findMany({ where: { maSan: courtId, batDau: { gte: day.start, lt: endDay } } }),
      db.baoTriSan.findMany({ where: { maSan: courtId, huyLuc: null, batDau: { lt: endDay }, ketThuc: { gt: day.start } } }),
    ]);
    const byStart = new Map(slots.map((slot) => [slot.batDau.getTime(), slot]));
    const now = Date.now();
    const result: { start: string; end: string; status: string; price: number | null }[] = [];
    for (let at = clock(hours.gioMo); at < clock(hours.gioDong); at += 30) {
      const startDate = new Date(day.start.getTime() + at * 60_000);
      const endDate = new Date(startDate.getTime() + BLOCK_MS);
      const candidates = prices.filter((price) => {
        const specific = price.ngayCuThe?.toISOString().slice(0, 10) === day.label;
        const weekly = price.ngayCuThe === null && price.thuTrongTuan === day.weekday;
        const effective = (!price.hieuLucTu || price.hieuLucTu <= day.sqlDate) && (!price.hieuLucDen || price.hieuLucDen >= day.sqlDate);
        return (specific || weekly) && effective && clock(price.gioBatDau) <= at && clock(price.gioKetThuc) >= at + 30;
      });
      const rule = candidates.sort((a, b) => Number(Boolean(b.ngayCuThe)) - Number(Boolean(a.ngayCuThe)) || b.phienBan - a.phienBan)[0];
      const slot = byStart.get(startDate.getTime());
      const blocked = maintenance.some((item) => item.batDau < endDate && item.ketThuc > startDate);
      const status = blocked ? 'BAO_TRI' : slot && slot.trangThai !== 'TRONG' && !(slot.trangThai === 'DANG_GIU' && slot.hanGiuCho && slot.hanGiuCho.getTime() <= now) ? slot.trangThai : startDate.getTime() <= now ? 'DA_QUA' : rule ? 'TRONG' : 'CHUA_CO_GIA';
      result.push({ start: time(at), end: time(at + 30), status, price: rule ? Math.round(Number(rule.donGiaGio) / 2) : null });
    }
    return { ...court, blocks: result };
  }

  async availability(rawId: unknown, rawDate: unknown) {
    const venueId = Number(rawId);
    if (!Number.isSafeInteger(venueId) || venueId < 1) throw new BadRequestException('Mã cơ sở không hợp lệ');
    const day = dateValue(rawDate);
    const venue = await this.venue(this.db, venueId);
    const courts = await this.db.san.findMany({ where: { maCumSan: venueId, trangThai: 'HOAT_DONG' }, select: { maSan: true }, orderBy: { maSan: 'asc' } });
    const rows = await Promise.all(courts.map((court) => this.blocks(this.db, venueId, court.maSan, day)));
    return { venue, date: day.label, blockMinutes: 30, serverTime: new Date(), courts: rows };
  }

  private async quoteIn(db: Db, value: ReturnType<typeof requestValue>) {
    const venue = await this.venue(db, value.venueId);
    const court = await this.blocks(db, value.venueId, value.courtId, value.day);
    const selected = Array.from({ length: value.duration / 30 }, (_, index) => court.blocks.find((block) => block.start === time(value.start + index * 30)));
    if (selected.some((block) => !block || block.status !== 'TRONG' || block.price === null)) throw new ConflictException('Khoảng giờ đã chọn không còn đủ chỗ hoặc chưa có giá');
    const priced = selected as { start: string; end: string; status: string; price: number }[];
    return { venue, court: { maSan: court.maSan, tenSan: court.tenSan }, date: value.day.label, start: time(value.start), end: time(value.start + value.duration), durationMinutes: value.duration, blocks: priced.map(({ start, end, price }) => ({ start, end, price })), total: priced.reduce((sum, block) => sum + block.price, 0) };
  }

  async quote(body: Record<string, unknown>) { return this.quoteIn(this.db, requestValue(body)); }

  async hold(actor: Actor, body: Record<string, unknown>) {
    if (!actor.profileComplete || !actor.soDienThoai || !actor.email) throw new ForbiddenException('Vui lòng hoàn thiện hồ sơ trước khi đặt sân');
    const contactPhone = actor.soDienThoai;
    const value = requestValue(body);
    const key = typeof body.maYeuCauTao === 'string' ? body.maYeuCauTao.trim() : '';
    if (!/^[A-Za-z0-9-]{16,100}$/.test(key)) throw new BadRequestException('Mã yêu cầu không hợp lệ');
    return this.db.$transaction(async (tx) => {
      // Acquire the court lock before any consistent read. Under MySQL REPEATABLE READ,
      // a read before the lock would keep an old slot snapshot after the lock is released.
      const lock = await tx.$queryRaw<{ maSan: number }[]>`SELECT maSan FROM san WHERE maSan = ${value.courtId} AND maCumSan = ${value.venueId} FOR UPDATE`;
      if (!lock.length) throw new NotFoundException('Không tìm thấy sân');
      const existing = await tx.donDat.findUnique({ where: { maYeuCauTao: key }, include: { chiTietDatSan: true } });
      if (existing) {
        const item = existing.chiTietDatSan[0];
        if (existing.maTaiKhoan !== actor.id || existing.maCumSan !== value.venueId || item?.maSan !== value.courtId || item.batDau.getTime() !== value.day.start.getTime() + value.start * 60_000 || item.ketThuc.getTime() !== value.day.start.getTime() + (value.start + value.duration) * 60_000) throw new ConflictException('Mã yêu cầu đã dùng cho lịch khác');
        return { maDon: existing.maDon, trangThai: existing.trangThai, hanGiuCho: existing.hanGiuCho, tongTien: existing.tongTien };
      }
      const startDate = new Date(value.day.start.getTime() + value.start * 60_000);
      const endDate = new Date(startDate.getTime() + value.duration * 60_000);
      const expired = await tx.slotSan.findMany({ where: { maSan: value.courtId, batDau: { gte: startDate, lt: endDate }, trangThai: 'DANG_GIU', hanGiuCho: { lte: new Date() } }, select: { maChiTiet: true } });
      for (const item of expired) {
        if (!item.maChiTiet) continue;
        const session = await tx.chiTietDatSan.findUnique({ where: { maChiTiet: item.maChiTiet }, select: { maDon: true } });
        await tx.slotSan.updateMany({ where: { maChiTiet: item.maChiTiet, trangThai: 'DANG_GIU' }, data: { maChiTiet: null, hanGiuCho: null, trangThai: 'TRONG', phienBan: { increment: 1 } } });
        await tx.chiTietDatSan.update({ where: { maChiTiet: item.maChiTiet }, data: { trangThai: 'HET_HAN' } });
        if (session) await tx.donDat.update({ where: { maDon: session.maDon }, data: { trangThai: 'HET_HAN' } });
      }
      const pending = await tx.donDat.count({ where: { maTaiKhoan: actor.id, trangThai: 'CHO_THANH_TOAN', hanGiuCho: { gt: new Date() } } });
      if (pending >= 2) throw new ConflictException('Bạn đang có hai đơn chờ thanh toán');
      const quote = await this.quoteIn(tx, value);
      const until = new Date(Date.now() + HOLD_MS);
      const order = await tx.donDat.create({ data: { maTaiKhoan: actor.id, maNguoiTao: actor.id, maCumSan: value.venueId, maYeuCauTao: key, loaiDon: 'VANG_LAI', tenLienHe: actor.hoTen, soDienThoaiLienHe: contactPhone, emailLienHe: actor.email, nguonTao: 'ONLINE', trangThai: 'CHO_THANH_TOAN', tongTien: quote.total, hanGiuCho: until, trangThaiHoan: 'KHONG' } });
      const session = await tx.chiTietDatSan.create({ data: { maDon: order.maDon, maSan: value.courtId, batDau: startDate, ketThuc: endDate, donGiaGio: quote.blocks[0].price * 2, thanhTien: quote.total, trangThai: 'DANG_GIU' } });
      await tx.giaBlockBuoi.createMany({ data: quote.blocks.map((block, index) => ({ maChiTiet: session.maChiTiet, batDau: new Date(startDate.getTime() + index * BLOCK_MS), giaCoBan: block.price, thanhTien: block.price, quyTacSnapshot: { source: 'weekly-or-date-price', start: block.start } })) });
      for (let index = 0; index < quote.blocks.length; index++) {
        const at = new Date(startDate.getTime() + index * BLOCK_MS);
        const claimed = await tx.slotSan.updateMany({ where: { maSan: value.courtId, batDau: at, trangThai: 'TRONG', maChiTiet: null, maBaoTri: null }, data: { maChiTiet: session.maChiTiet, trangThai: 'DANG_GIU', hanGiuCho: until, phienBan: { increment: 1 } } });
        if (claimed.count === 0) {
          const occupied = await tx.slotSan.findUnique({ where: { maSan_batDau: { maSan: value.courtId, batDau: at } } });
          if (occupied) throw new ConflictException('Khoảng giờ đã có người giữ');
          await tx.slotSan.create({ data: { maSan: value.courtId, batDau: at, maChiTiet: session.maChiTiet, trangThai: 'DANG_GIU', hanGiuCho: until } });
        }
      }
      return { maDon: order.maDon, trangThai: order.trangThai, hanGiuCho: until, tongTien: quote.total };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async mine(actor: Actor) {
    const orders = await this.db.donDat.findMany({ where: { maTaiKhoan: actor.id }, select: { maDon: true, maCumSan: true, trangThai: true, tongTien: true, hanGiuCho: true, ngayTao: true, cumSan: { select: { tenCumSan: true, diaChi: true } }, chiTietDatSan: { select: { maChiTiet: true, batDau: true, ketThuc: true, trangThai: true, san: { select: { tenSan: true } } } } }, orderBy: { ngayTao: 'desc' }, take: 50 });
    return orders.map((order) => ({ ...order, trangThai: order.trangThai === 'CHO_THANH_TOAN' && order.hanGiuCho <= new Date() ? 'HET_HAN' : order.trangThai }));
  }

  async cancel(actor: Actor, rawId: unknown) {
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id < 1) throw new BadRequestException('Mã đơn không hợp lệ');
    return this.db.$transaction(async (tx) => {
      const order = await tx.donDat.findFirst({ where: { maDon: id, maTaiKhoan: actor.id }, include: { chiTietDatSan: true } });
      if (!order) throw new NotFoundException('Không tìm thấy đơn của bạn');
      if (order.trangThai !== 'CHO_THANH_TOAN') throw new ConflictException('Đơn không còn chờ thanh toán');
      const session = order.chiTietDatSan[0];
      if (!session) throw new ConflictException('Đơn chưa có buổi');
      await tx.$queryRaw`SELECT maSan FROM san WHERE maSan = ${session.maSan} FOR UPDATE`;
      await tx.slotSan.updateMany({ where: { maChiTiet: session.maChiTiet, trangThai: 'DANG_GIU' }, data: { maChiTiet: null, hanGiuCho: null, trangThai: 'TRONG', phienBan: { increment: 1 } } });
      await tx.chiTietDatSan.update({ where: { maChiTiet: session.maChiTiet }, data: { trangThai: 'DA_HUY' } });
      await tx.donDat.update({ where: { maDon: id }, data: { trangThai: 'DA_HUY' } });
      return { ok: true };
    });
  }
}
