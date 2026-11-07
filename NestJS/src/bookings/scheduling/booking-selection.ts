import { BadRequestException } from '@nestjs/common';
import { calendarDate } from '../../venues/params.js';
import { COURT_HOURS } from '../../venues/pricing.js';
import { clockMinutes, clockText } from './booking-time.js';
import type { BookingSlotDto, QuoteBookingDto } from '../dto/booking.dto.js';

// Canonical order makes the cart independent of click order and retry order.
// Do not check current time here: retries must still retrieve an expired order.
export function normalizeSelection(dto: QuoteBookingDto): BookingSlotDto[] {
  let slots: BookingSlotDto[];
  if (dto.slots !== undefined) {
    if (
      !Array.isArray(dto.slots) ||
      [dto.courtId, dto.date, dto.from, dto.to].some(
        (value) => value !== undefined,
      )
    )
      throw new BadRequestException(
        'Chỉ gửi danh sách ô hoặc một khoảng giờ, không gửi cả hai.',
      );
    slots = dto.slots;
  } else {
    if (!dto.courtId || !dto.date || !dto.from || !dto.to)
      throw new BadRequestException('Chưa chọn khung giờ.');
    const start = clockMinutes(dto.from),
      end = clockMinutes(dto.to);
    if (end <= start || start < 360 || end > 1380)
      throw new BadRequestException('Chọn giờ trong khoảng 06:00–23:00.');
    slots = [];
    for (let value = start; value < end; value += COURT_HOURS.blockMinutes)
      slots.push({
        courtId: dto.courtId,
        date: dto.date,
        from: clockText(value),
      });
  }
  if (!slots.length || slots.length > 200)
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
