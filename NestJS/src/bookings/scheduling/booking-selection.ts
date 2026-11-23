import { BadRequestException } from '@nestjs/common';
import { calendarDate } from '../../venues/params.js';
import { COURT_HOURS } from '../../venues/pricing.js';
import {
  RECURRING_MAX_DAYS,
  RECURRING_MIN_DAYS,
  clockMinutes,
  clockText,
} from './booking-time.js';
import type { BookingSlotDto, QuoteBookingDto } from '../dto/booking.dto.js';

// Canonical order makes the cart independent of click order and retry order.
// Do not check current time here: retries must still retrieve an expired order.
export function normalizeSelection(dto: QuoteBookingDto): BookingSlotDto[] {
  let slots: BookingSlotDto[];
  const recurringDays = dto.recurringDays ?? 0;
  if (dto.weekdays !== undefined && !recurringDays)
    throw new BadRequestException('Chỉ lịch cố định mới được chọn thứ trong tuần.');
  if (
    dto.recurringDays !== undefined &&
    (!Number.isInteger(recurringDays) ||
      recurringDays < RECURRING_MIN_DAYS ||
      recurringDays > RECURRING_MAX_DAYS)
  )
    throw new BadRequestException(
      'Lịch cố định cần từ 30 đến 90 ngày liên tiếp.',
    );
  if (dto.slots !== undefined) {
    if (
      !Array.isArray(dto.slots) ||
      recurringDays > 0 ||
      [dto.courtId, dto.date, dto.from, dto.to].some(
        (value) => value !== undefined,
      )
    )
      throw new BadRequestException(
        'Chỉ gửi danh sách ô hoặc một khoảng giờ. Lịch cố định cần một khoảng giờ.',
      );
    slots = dto.slots;
  } else {
    if (!dto.courtId || !dto.date || !dto.from || !dto.to)
      throw new BadRequestException('Chưa chọn khung giờ.');
    const start = clockMinutes(dto.from),
      end = clockMinutes(dto.to);
    if (end <= start || start < 360 || end > 1380)
      throw new BadRequestException('Chọn giờ trong khoảng 06:00–23:00.');
    const date = calendarDate(dto.date);
    if (dto.weekdays && !dto.weekdays.includes(date.getUTCDay()))
      throw new BadRequestException('Ngày bắt đầu phải thuộc một trong các thứ đã chọn.');
    slots = [];
    for (let day = 0; day < (recurringDays || 1); day++, date.setUTCDate(date.getUTCDate() + 1)) {
      if (dto.weekdays && !dto.weekdays.includes(date.getUTCDay())) continue;
      const slotDate = date.toISOString().slice(0, 10);
      for (let value = start; value < end; value += COURT_HOURS.blockMinutes)
        slots.push({
          courtId: dto.courtId,
          date: slotDate,
          from: clockText(value),
        });
    }
  }
  if (!slots.length || (!recurringDays && slots.length > 200))
    throw new BadRequestException('Mỗi đơn chọn từ 1 đến 200 ô 30 phút.');
  const keys = new Set<string>();
  for (const slot of slots) {
    calendarDate(slot.date);
    const start = clockMinutes(slot.from);
    if (
      start < 360 ||
      start >= 1380 ||
      !Number.isInteger(slot.courtId) ||
      slot.courtId < 1
    )
      throw new BadRequestException('Khung giờ hoặc sân không hợp lệ.');
    const key = `${slot.courtId}:${slot.date}:${slot.from}`;
    if (keys.has(key))
      throw new BadRequestException('Danh sách có ô khung giờ bị lặp.');
    keys.add(key);
  }
  return slots
    .map((slot) => ({
      courtId: slot.courtId,
      date: slot.date,
      from: slot.from,
    }))
    .sort(
      (a, b) =>
        a.courtId - b.courtId ||
        a.date.localeCompare(b.date) ||
        a.from.localeCompare(b.from),
    );
}
