import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

export const COURT_HOURS = { opensAt: '06:00', closesAt: '23:00', blockMinutes: 30 };

type PriceRule = {
  ngayCuThe: Date | null;
  thuTrongTuan: number | null;
  gioBatDau: Date;
  gioKetThuc: Date;
  donGiaGio: Prisma.Decimal;
};

export type PricePeriod = {
  from: string;
  to: string;
  hourlyRate: string | null;
  blockPrice: string | null;
  source: 'date' | 'weekday' | 'missing';
};

function minutes(time: Date) {
  return time.getUTCHours() * 60 + time.getUTCMinutes();
}

function clock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

// DATE/TIME are local calendar values encoded with UTC getters, never instants.
export function resolvePrices(rules: PriceRule[], date: Date): PricePeriod[] {
  const periods: PricePeriod[] = [];
  for (let start = 6 * 60; start < 23 * 60; start += COURT_HOURS.blockMinutes) {
    const end = start + COURT_HOURS.blockMinutes;
    const matching = rules.filter((rule) =>
      minutes(rule.gioBatDau) <= start && minutes(rule.gioKetThuc) >= end,
    );
    const specific = matching.filter((rule) => rule.ngayCuThe?.getTime() === date.getTime());
    const candidates = specific.length ? specific : matching.filter((rule) =>
      rule.ngayCuThe === null && rule.thuTrongTuan === date.getUTCDay(),
    );
    if (candidates.length > 1) {
      throw new ConflictException('Bảng giá bị chồng lấn. Vui lòng liên hệ người quản lý sân.');
    }
    const rule = candidates[0];
    const period: PricePeriod = {
      from: clock(start), to: clock(end),
      hourlyRate: rule?.donGiaGio.toFixed(2) ?? null,
      blockPrice: rule?.donGiaGio.mul(COURT_HOURS.blockMinutes).div(60).toFixed(2) ?? null,
      source: rule ? (specific.length ? 'date' : 'weekday') : 'missing',
    };
    const previous = periods.at(-1);
    if (previous && previous.to === period.from && previous.hourlyRate === period.hourlyRate && previous.source === period.source) {
      previous.to = period.to;
    } else {
      periods.push(period);
    }
  }
  return periods;
}
