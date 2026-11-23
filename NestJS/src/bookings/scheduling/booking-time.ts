import { BadRequestException } from '@nestjs/common';
import { calendarDate } from '../../venues/params.js';
import { COURT_HOURS } from '../../venues/pricing.js';

export const HOLD_SECONDS = 600;
export const BOOKING_TIME_ZONE = 'Asia/Ho_Chi_Minh';
export const RECURRING_MIN_DAYS = 30;
export const RECURRING_MAX_DAYS = 90;
export const RECURRING_DISCOUNT = 0.1;

export function recurringRule(date: string, days: number, weekdays?: number[]) {
  const start = calendarDate(date);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + days - 1);
  return {
    ngayBatDau: start,
    ngayKetThuc: end,
    cacThu: weekdays ? [...weekdays].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6],
  };
}

export function clockMinutes(value: string): number {
  if (!/^\d{2}:\d{2}$/.test(value))
    throw new BadRequestException('Giờ phải có dạng HH:mm.');
  const [hour, minute] = value.split(':').map(Number);
  if (hour > 23 || minute > 59 || minute % COURT_HOURS.blockMinutes !== 0)
    throw new BadRequestException('Giờ đặt sân phải theo bước 30 phút.');
  return hour * 60 + minute;
}

export function clockText(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function localInstant(date: string, minutes: number): Date {
  return new Date(`${date}T${clockText(minutes)}:00+07:00`);
}

export function selectionTimes(
  date: string,
  from: string,
  to: string,
  now: Date,
) {
  const calendar = calendarDate(date);
  const start = clockMinutes(from),
    end = clockMinutes(to);
  if (
    start < clockMinutes(COURT_HOURS.opensAt) ||
    end > clockMinutes(COURT_HOURS.closesAt) ||
    end <= start
  )
    throw new BadRequestException(
      'Chọn khoảng giờ liên tiếp trong giờ hoạt động 06:00–23:00.',
    );
  const startsAt = localInstant(date, start),
    endsAt = localInstant(date, end);
  if (startsAt <= now)
    throw new BadRequestException('Không thể đặt khung giờ đã bắt đầu.');
  return { calendar, start, end, startsAt, endsAt };
}

export function overlaps(
  a: { start: Date; end: Date },
  b: { start: Date; end: Date },
): boolean {
  return a.start < b.end && a.end > b.start;
}
