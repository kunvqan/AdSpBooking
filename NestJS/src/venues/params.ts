import { BadRequestException } from '@nestjs/common';

export function positiveInteger(value: unknown, label: string, fallback?: number, max = 2_147_483_647): number {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > max) {
    throw new BadRequestException(`${label} phải là số nguyên từ 1 đến ${max}.`);
  }
  return Number(value);
}

export function searchText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > 100) {
    throw new BadRequestException('Từ khóa tìm kiếm phải là chuỗi tối đa 100 ký tự.');
  }
  return value.trim();
}

export function calendarDate(value: unknown): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('Ngày phải có định dạng YYYY-MM-DD.');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Ngày không hợp lệ.');
  }
  return date;
}
