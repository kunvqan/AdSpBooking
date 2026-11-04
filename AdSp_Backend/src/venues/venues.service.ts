import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Actor } from '../auth/auth.service.js';

const STAFF_RIGHTS = ['LICH_XEM', 'DON_XEM', 'POS', 'CHECK_IN', 'GIA_SUA', 'BAO_CAO_XEM', 'TAI_CHINH_XEM'] as const;

function stringValue(value: unknown, label: string, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`${label} không hợp lệ`);
  return value.trim();
}

function idValue(value: unknown): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new BadRequestException('Mã không hợp lệ');
  return id;
}

function timeValue(value: unknown): Date {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):(00|30)$/.test(value)) throw new BadRequestException('Giờ phải theo mốc 30 phút HH:mm');
  return new Date(`1970-01-01T${value}:00.000Z`);
}

function minute(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

function sameCoordinate(stored: { toString(): string } | null, input: number | null): boolean {
  return stored === null ? input === null : input !== null && Number(stored) === input;
}

@Injectable()
export class VenuesService {
  constructor(private readonly db: PrismaService) {}

  private async membership(actor: Actor, venueId: number, right?: string) {
    const member = await this.db.taiKhoanCumSan.findUnique({
      where: { maTaiKhoan_maCumSan: { maTaiKhoan: actor.id, maCumSan: venueId } },
      include: { quyen: true },
    });
    if (!member?.hoatDong || (right && member.vaiTroCoSo !== 'CHU_SAN' && !member.quyen.some((item) => item.maQuyen === right))) {
      throw new ForbiddenException('Bạn không có quyền tại cơ sở này');
    }
    return member;
  }

  private async owner(actor: Actor, venueId: number) {
    const member = await this.membership(actor, venueId);
    const venue = await this.db.cumSan.findUnique({ where: { maCumSan: venueId }, select: { maChuSoHuu: true, daDuyetLuc: true } });
    if (member.vaiTroCoSo !== 'CHU_SAN' || venue?.maChuSoHuu !== actor.id || !venue.daDuyetLuc) {
      throw new ForbiddenException('Chỉ chủ sân của cơ sở được thao tác');
    }
  }

  async submit(actor: Actor, body: Record<string, unknown>) {
    if (!actor.profileComplete) throw new ForbiddenException('Vui lòng hoàn thiện hồ sơ và số điện thoại trước khi đăng ký cơ sở');
    const key = stringValue(body.maYeuCauGui, 'Mã yêu cầu', 100);
    const tenCumSan = stringValue(body.tenCumSan, 'Tên cơ sở', 150);
    const diaChi = stringValue(body.diaChi, 'Địa chỉ', 255);
    const soDienThoai = stringValue(body.soDienThoai, 'Số điện thoại', 20);
    if (!/^0\d{9,10}$/.test(soDienThoai)) throw new BadRequestException('Số điện thoại không hợp lệ');
    const email = body.email == null || body.email === '' ? null : stringValue(body.email, 'Email', 254);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Email không hợp lệ');
    const moTa = body.moTa == null || body.moTa === '' ? null : stringValue(body.moTa, 'Mô tả', 2000);
    const viDo = body.viDo == null || body.viDo === '' ? null : Number(Number(body.viDo).toFixed(7));
    const kinhDo = body.kinhDo == null || body.kinhDo === '' ? null : Number(Number(body.kinhDo).toFixed(7));
    if ((viDo != null && (!Number.isFinite(viDo) || Math.abs(viDo) > 90)) || (kinhDo != null && (!Number.isFinite(kinhDo) || Math.abs(kinhDo) > 180))) {
      throw new BadRequestException('Tọa độ không hợp lệ');
    }
    const existing = await this.db.yeuCauDangKyCumSan.findUnique({ where: { maYeuCauGui: key } });
    if (existing) {
      if (existing.maNguoiNop !== actor.id || existing.tenCumSan !== tenCumSan || existing.diaChi !== diaChi || existing.soDienThoai !== soDienThoai || existing.email !== email || existing.moTa !== moTa || !sameCoordinate(existing.viDo, viDo) || !sameCoordinate(existing.kinhDo, kinhDo)) {
        throw new ConflictException('Mã yêu cầu đã dùng với nội dung khác');
      }
      return existing;
    }
    try {
      return await this.db.yeuCauDangKyCumSan.create({ data: { maYeuCauGui: key, maNguoiNop: actor.id, tenCumSan, diaChi, soDienThoai, email, moTa, viDo, kinhDo } });
    } catch (error: unknown) {
      if (String(error).includes('P2002')) {
        const duplicate = await this.db.yeuCauDangKyCumSan.findUnique({ where: { maYeuCauGui: key } });
        if (duplicate?.maNguoiNop === actor.id && duplicate.tenCumSan === tenCumSan && duplicate.diaChi === diaChi && duplicate.soDienThoai === soDienThoai && duplicate.email === email && duplicate.moTa === moTa && sameCoordinate(duplicate.viDo, viDo) && sameCoordinate(duplicate.kinhDo, kinhDo)) return duplicate;
        throw new ConflictException('Mã yêu cầu đã dùng với nội dung khác');
      }
      throw error;
    }
  }

  mine(actor: Actor) {
    return this.db.yeuCauDangKyCumSan.findMany({ where: { maNguoiNop: actor.id }, orderBy: { ngayTao: 'desc' } });
  }

  applications(actor: Actor) {
    if (!actor.admin) throw new ForbiddenException('Chỉ Admin được xem hồ sơ');
    return this.db.yeuCauDangKyCumSan.findMany({ include: { nguoiNop: { select: { hoTen: true, soDienThoai: true } } }, orderBy: { ngayTao: 'desc' }, take: 100 });
  }

  async decide(actor: Actor, rawId: unknown, approve: boolean, reason?: unknown) {
    if (!actor.admin) throw new ForbiddenException('Chỉ Admin được duyệt cơ sở');
    const id = idValue(rawId);
    const lyDoTuChoi = approve ? null : stringValue(reason, 'Lý do từ chối', 500);
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ trangThai: string }[]>`SELECT trangThai FROM yeu_cau_dang_ky_cum_san WHERE maYeuCau = ${id} FOR UPDATE`;
      if (!rows.length) throw new NotFoundException('Không tìm thấy hồ sơ');
      if (rows[0].trangThai !== 'CHO_DUYET') throw new ConflictException('Hồ sơ đã được xử lý');
      const request = await tx.yeuCauDangKyCumSan.findUniqueOrThrow({ where: { maYeuCau: id } });
      const now = new Date();
      let venueId: number | null = null;
      if (approve) {
        const venue = await tx.cumSan.create({ data: {
          tenCumSan: request.tenCumSan, diaChi: request.diaChi, soDienThoai: request.soDienThoai,
          email: request.email, moTa: request.moTa, viDo: request.viDo, kinhDo: request.kinhDo,
          maChuSoHuu: request.maNguoiNop, daDuyetLuc: now, congKhai: false,
        } });
        venueId = venue.maCumSan;
        await tx.taiKhoanCumSan.create({ data: { maTaiKhoan: request.maNguoiNop, maCumSan: venueId, vaiTroCoSo: 'CHU_SAN' } });
      }
      return tx.yeuCauDangKyCumSan.update({ where: { maYeuCau: id }, data: {
        trangThai: approve ? 'DA_DUYET' : 'TU_CHOI', maNguoiDuyet: actor.id,
        duyetLuc: now, lyDoTuChoi, maCumSan: venueId,
      } });
    });
  }

  publicVenues() {
    return this.db.cumSan.findMany({ where: { congKhai: true, daDuyetLuc: { not: null } }, select: {
      maCumSan: true, tenCumSan: true, diaChi: true, quanHuyen: true, tinhThanh: true,
      soDienThoai: true, moTa: true, viDo: true, kinhDo: true,
      danhSachSan: { where: { trangThai: 'HOAT_DONG' }, select: { maSan: true, tenSan: true } },
    }, orderBy: { tenCumSan: 'asc' } });
  }

  async managed(actor: Actor) {
    const assignments = await this.db.taiKhoanCumSan.findMany({ where: { maTaiKhoan: actor.id, hoatDong: true }, include: { cumSan: { select: { maCumSan: true, tenCumSan: true, diaChi: true, congKhai: true } }, quyen: true } });
    return assignments.map((item) => ({ ...item.cumSan, vaiTroCoSo: item.vaiTroCoSo, quyen: item.quyen.map((right) => right.maQuyen) }));
  }

  async detail(actor: Actor, rawId: unknown) {
    const id = idValue(rawId);
    await this.membership(actor, id);
    return this.db.cumSan.findUniqueOrThrow({ where: { maCumSan: id }, include: {
      danhSachSan: { select: { maSan: true, tenSan: true, trangThai: true, chatLieu: true } },
      gioHoatDong: true, chinhSachHuy: { orderBy: { phienBan: 'desc' }, take: 1 },
    } });
  }

  async update(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const data: { tenCumSan?: string; diaChi?: string; soDienThoai?: string; email?: string | null; moTa?: string | null } = {};
    if (body.tenCumSan !== undefined) data.tenCumSan = stringValue(body.tenCumSan, 'Tên cơ sở', 150);
    if (body.diaChi !== undefined) data.diaChi = stringValue(body.diaChi, 'Địa chỉ', 255);
    if (body.soDienThoai !== undefined) data.soDienThoai = stringValue(body.soDienThoai, 'Số điện thoại', 20);
    if (body.email !== undefined) data.email = body.email === '' ? null : stringValue(body.email, 'Email', 254);
    if (body.moTa !== undefined) data.moTa = body.moTa === '' ? null : stringValue(body.moTa, 'Mô tả', 2000);
    if (!Object.keys(data).length) throw new BadRequestException('Không có thông tin để cập nhật');
    return this.db.cumSan.update({ where: { maCumSan: id }, data });
  }

  async addCourt(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const tenSan = stringValue(body.tenSan, 'Tên sân', 50);
    return this.db.san.create({ data: { maCumSan: id, tenSan, trangThai: 'HOAT_DONG', chatLieu: typeof body.chatLieu === 'string' ? body.chatLieu.trim().slice(0, 100) : null } });
  }

  async hours(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const list = body.gioHoatDong;
    if (!Array.isArray(list) || list.length < 1 || list.length > 7) throw new BadRequestException('Cần khai báo giờ hoạt động');
    const rows = list.map((item: unknown) => {
      const row = item as Record<string, unknown>;
      const day = Number(row.thuTrongTuan);
      const start = timeValue(row.gioMo);
      const end = timeValue(row.gioDong);
      if (!Number.isInteger(day) || day < 0 || day > 6 || minute(start) >= minute(end)) throw new BadRequestException('Giờ hoạt động không hợp lệ');
      return { maCumSan: id, thuTrongTuan: day, gioMo: start, gioDong: end };
    });
    if (new Set(rows.map((row) => row.thuTrongTuan)).size !== rows.length) throw new BadRequestException('Trùng thứ trong tuần');
    const future = await this.db.chiTietDatSan.count({ where: { san: { maCumSan: id }, batDau: { gt: new Date() }, trangThai: { in: ['DA_DAT', 'DA_CHECK_IN'] } } });
    if (future) throw new ConflictException('Cơ sở có buổi tương lai; cần xử lý lịch trước khi đổi giờ');
    return this.db.$transaction(async (tx) => {
      await tx.gioHoatDong.deleteMany({ where: { maCumSan: id } });
      await tx.gioHoatDong.createMany({ data: rows });
      return tx.gioHoatDong.findMany({ where: { maCumSan: id }, orderBy: { thuTrongTuan: 'asc' } });
    });
  }

  async price(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.membership(actor, id, 'GIA_SUA');
    const courtId = idValue(body.maSan);
    const court = await this.db.san.findFirst({ where: { maSan: courtId, maCumSan: id } });
    if (!court) throw new NotFoundException('Không tìm thấy sân trong cơ sở');
    const day = Number(body.thuTrongTuan);
    const start = timeValue(body.gioBatDau);
    const end = timeValue(body.gioKetThuc);
    const price = Number(body.donGiaGio);
    if (!Number.isInteger(day) || day < 0 || day > 6 || minute(start) >= minute(end) || !Number.isSafeInteger(price) || price <= 0) throw new BadRequestException('Quy tắc giá không hợp lệ');
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maSan FROM san WHERE maSan = ${courtId} FOR UPDATE`;
      const overlap = await tx.bangGia.findFirst({ where: { maSan: courtId, thuTrongTuan: day, ngayCuThe: null, gioBatDau: { lt: end }, gioKetThuc: { gt: start } } });
      if (overlap) throw new ConflictException('Khung giá bị chồng lấn');
      return tx.bangGia.create({ data: { maSan: courtId, thuTrongTuan: day, gioBatDau: start, gioKetThuc: end, donGiaGio: price } });
    });
  }

  async policy(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const before = Number(body.baoTruocPhut);
    const rate = Number(body.tyLeHoan);
    if (!Number.isSafeInteger(before) || before < 0 || !Number.isFinite(rate) || rate < 0 || rate > 1) throw new BadRequestException('Chính sách hủy không hợp lệ');
    return this.db.$transaction(async (tx) => {
      const latest = await tx.chinhSachHuy.findFirst({ where: { maCumSan: id }, orderBy: { phienBan: 'desc' } });
      return tx.chinhSachHuy.create({ data: { maCumSan: id, phienBan: (latest?.phienBan ?? 0) + 1, hieuLucTu: new Date(), baoTruocPhut: before, tyLeHoan: rate } });
    });
  }

  private async missing(id: number): Promise<string[]> {
    const venue = await this.db.cumSan.findUniqueOrThrow({ where: { maCumSan: id }, include: { danhSachSan: { where: { trangThai: 'HOAT_DONG' }, include: { bangGia: true } }, gioHoatDong: true, chinhSachHuy: { take: 1 } } });
    const missing: string[] = [];
    if (!venue.daDuyetLuc || !venue.maChuSoHuu) missing.push('Cơ sở chưa được duyệt');
    if (!venue.tenCumSan || !venue.diaChi || !venue.soDienThoai) missing.push('Thông tin liên hệ');
    if (!venue.gioHoatDong.length) missing.push('Giờ hoạt động');
    if (!venue.danhSachSan.length) missing.push('Sân con');
    if (!venue.chinhSachHuy.length) missing.push('Chính sách hủy');
    for (const court of venue.danhSachSan) {
      for (const hours of venue.gioHoatDong) {
        for (let at = minute(hours.gioMo); at < minute(hours.gioDong); at += 30) {
          const covered = court.bangGia.some((price) => price.thuTrongTuan === hours.thuTrongTuan && price.ngayCuThe === null && minute(price.gioBatDau) <= at && minute(price.gioKetThuc) >= at + 30);
          if (!covered) { missing.push(`Giá sân ${court.tenSan} thứ ${hours.thuTrongTuan}, ${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`); break; }
        }
      }
    }
    return missing;
  }

  async readiness(actor: Actor, rawId: unknown) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const missing = await this.missing(id);
    return { ready: missing.length === 0, missing };
  }

  async publish(actor: Actor, rawId: unknown, publicValue: unknown) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    if (typeof publicValue !== 'boolean') throw new BadRequestException('Trạng thái công khai không hợp lệ');
    if (publicValue) {
      const missing = await this.missing(id);
      if (missing.length) throw new ConflictException({ message: 'Cơ sở chưa đủ cấu hình', missing });
    }
    return this.db.cumSan.update({ where: { maCumSan: id }, data: { congKhai: publicValue }, select: { maCumSan: true, congKhai: true } });
  }

  async staff(actor: Actor, rawId: unknown) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    return this.db.taiKhoanCumSan.findMany({ where: { maCumSan: id }, select: { maTaiKhoan: true, vaiTroCoSo: true, hoatDong: true, quyen: { select: { maQuyen: true } }, taiKhoan: { select: { hoTen: true, soDienThoai: true, email: true } } } });
  }

  async assign(actor: Actor, rawId: unknown, body: Record<string, unknown>) {
    const id = idValue(rawId);
    await this.owner(actor, id);
    const phone = stringValue(body.soDienThoai, 'Số điện thoại nhân viên', 20);
    const rights = body.quyen;
    if (!Array.isArray(rights) || rights.some((right) => typeof right !== 'string' || !STAFF_RIGHTS.includes(right as typeof STAFF_RIGHTS[number]))) throw new BadRequestException('Quyền nhân viên không hợp lệ');
    const effectiveRights = [...new Set(['LICH_XEM', 'DON_XEM', ...(rights as string[])])];
    const account = await this.db.taiKhoan.findUnique({ where: { soDienThoai: phone } });
    if (!account || account.trangThai !== 'HOAT_DONG') throw new NotFoundException('Không tìm thấy tài khoản đã đăng ký');
    if (account.maTaiKhoan === actor.id) throw new BadRequestException('Chủ sân đã có quyền quản lý');
    return this.db.$transaction(async (tx) => {
      const current = await tx.taiKhoanCumSan.findUnique({ where: { maTaiKhoan_maCumSan: { maTaiKhoan: account.maTaiKhoan, maCumSan: id } } });
      if (current?.vaiTroCoSo === 'CHU_SAN') throw new ConflictException('Không thể thay quyền chủ sân');
      await tx.taiKhoanCumSan.upsert({ where: { maTaiKhoan_maCumSan: { maTaiKhoan: account.maTaiKhoan, maCumSan: id } }, create: { maTaiKhoan: account.maTaiKhoan, maCumSan: id, vaiTroCoSo: 'NHAN_VIEN' }, update: { hoatDong: true } });
      await tx.quyenCumSan.deleteMany({ where: { maTaiKhoan: account.maTaiKhoan, maCumSan: id } });
      await tx.quyenCumSan.createMany({ data: effectiveRights.map((right) => ({ maTaiKhoan: account.maTaiKhoan, maCumSan: id, maQuyen: right })) });
      return { maTaiKhoan: account.maTaiKhoan, hoTen: account.hoTen, quyen: effectiveRights };
    });
  }

  async revoke(actor: Actor, rawId: unknown, rawUserId: unknown) {
    const id = idValue(rawId);
    const userId = idValue(rawUserId);
    await this.owner(actor, id);
    const assignment = await this.db.taiKhoanCumSan.findUnique({ where: { maTaiKhoan_maCumSan: { maTaiKhoan: userId, maCumSan: id } } });
    if (!assignment || assignment.vaiTroCoSo === 'CHU_SAN') throw new ConflictException('Không thể thu hồi phân công này');
    await this.db.taiKhoanCumSan.update({ where: { maTaiKhoan_maCumSan: { maTaiKhoan: userId, maCumSan: id } }, data: { hoatDong: false } });
    return { ok: true };
  }

  async calendar(actor: Actor, rawId: unknown, day: unknown) {
    const id = idValue(rawId);
    await this.membership(actor, id, 'LICH_XEM');
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) throw new BadRequestException('Ngày không hợp lệ');
    const start = new Date(`${day}T00:00:00+07:00`);
    const end = new Date(start.getTime() + 86400_000);
    return this.db.san.findMany({ where: { maCumSan: id }, select: { maSan: true, tenSan: true, trangThai: true, slot: { where: { batDau: { gte: start, lt: end } }, select: { batDau: true, trangThai: true } } }, orderBy: { maSan: 'asc' } });
  }

  async orders(actor: Actor, rawId: unknown) {
    const id = idValue(rawId);
    await this.membership(actor, id, 'DON_XEM');
    return this.db.donDat.findMany({ where: { maCumSan: id }, select: {
      maDon: true, tenLienHe: true, soDienThoaiLienHe: true, emailLienHe: true,
      ngayTao: true, trangThai: true, tongTien: true, nguonTao: true,
      chiTietDatSan: { select: { maChiTiet: true, batDau: true, ketThuc: true, trangThai: true, san: { select: { tenSan: true } } } },
    }, orderBy: { ngayTao: 'desc' }, take: 100 });
  }

  async customers(actor: Actor, rawId: unknown) {
    const orders = await this.orders(actor, rawId);
    const byPhone = new Map<string, { hoTen: string; soDienThoai: string; soDon: number; donGanNhat: Date }>();
    for (const order of orders) {
      const previous = byPhone.get(order.soDienThoaiLienHe);
      if (previous) previous.soDon += 1;
      else byPhone.set(order.soDienThoaiLienHe, { hoTen: order.tenLienHe, soDienThoai: order.soDienThoaiLienHe, soDon: 1, donGanNhat: order.ngayTao });
    }
    return [...byPhone.values()];
  }
}
