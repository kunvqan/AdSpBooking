import { BadRequestException } from '@nestjs/common';
import { divisions } from './divisions.js';

export type Address = {
  maTinh: string;
  tenTinh: string;
  maXa: string;
  tenXa: string;
  diaChiChiTiet: string;
};

export function provinces() {
  return divisions.map(({ code, name }) => ({ code, name }));
}

export function wards(provinceCode: string) {
  const province = divisions.find(({ code }) => code === provinceCode);
  if (!province) throw new BadRequestException('Tỉnh/thành không hợp lệ');
  return province.wards;
}

export function addressFrom(data: Record<string, unknown>): Address {
  const maTinh = typeof data.maTinh === 'string' ? data.maTinh : '';
  const maXa = typeof data.maXa === 'string' ? data.maXa : '';
  const diaChiChiTiet = typeof data.diaChiChiTiet === 'string' ? data.diaChiChiTiet.trim() : '';
  const province = divisions.find(({ code }) => code === maTinh);
  const ward = province?.wards.find(({ code }) => code === maXa);
  if (!province || !ward) throw new BadRequestException('Vui lòng chọn tỉnh/thành và xã/phường hợp lệ');
  if (diaChiChiTiet.length < 3 || diaChiChiTiet.length > 255) {
    throw new BadRequestException('Vui lòng nhập số nhà, tên đường hoặc địa chỉ chi tiết (3–255 ký tự)');
  }
  return { maTinh, tenTinh: province.name, maXa, tenXa: ward.name, diaChiChiTiet };
}

export function birthDate(value: unknown): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('Ngày sinh phải có dạng YYYY-MM-DD');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value || value < '1900-01-01' || date.getTime() > Date.now()) {
    throw new BadRequestException('Ngày sinh không hợp lệ');
  }
  return date;
}
