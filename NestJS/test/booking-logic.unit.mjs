import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '../dist/generated/prisma/client.js';
import {
  BOOKING_TIME_ZONE,
  HOLD_SECONDS,
  RECURRING_DISCOUNT,
  RECURRING_MAX_DAYS,
  RECURRING_MIN_DAYS,
  clockMinutes,
  clockText,
  localInstant,
  overlaps,
  recurringRule,
  selectionTimes,
} from '../dist/bookings/scheduling/booking-time.js';
import { normalizeSelection } from '../dist/bookings/scheduling/booking-selection.js';
import { resolvePrices } from '../dist/venues/pricing.js';

const date = '2030-01-07';
const future = new Date('2029-01-01T00:00:00.000Z');
const base = { courtId: 1, date, from: '07:00', to: '08:00' };
const at = (hour, minute = 0) => new Date(Date.UTC(1970, 0, 1, hour, minute));
const weekday = (from, to, rate, day = 1) => ({
  ngayCuThe: null,
  thuTrongTuan: day,
  gioBatDau: at(...from),
  gioKetThuc: at(...to),
  donGiaGio: new Prisma.Decimal(rate),
});
const specific = (from, to, rate) => ({
  ngayCuThe: new Date(`${date}T00:00:00.000Z`),
  thuTrongTuan: null,
  gioBatDau: at(...from),
  gioKetThuc: at(...to),
  donGiaGio: new Prisma.Decimal(rate),
});
const cases = [
  ['WB01 constants describe the configured booking rules', () => {
    assert.equal(BOOKING_TIME_ZONE, 'Asia/Ho_Chi_Minh');
    assert.equal(HOLD_SECONDS, 600);
    assert.equal(RECURRING_MIN_DAYS, 30);
    assert.equal(RECURRING_MAX_DAYS, 90);
    assert.equal(RECURRING_DISCOUNT, 0.1);
  }],
  ['WB02 parses a valid half-hour boundary', () => assert.equal(clockMinutes('06:30'), 390)],
  ['WB03 rejects malformed clock text', () => assert.throws(() => clockMinutes('6:30'))],
  ['WB04 rejects a non-half-hour clock value', () => assert.throws(() => clockMinutes('06:15'))],
  ['WB05 rejects hours outside a calendar day', () => assert.throws(() => clockMinutes('24:00'))],
  ['WB06 formats a clock value with zero padding', () => assert.equal(clockText(390), '06:30')],
  ['WB07 converts a local Vietnam clock value to the correct instant', () => {
    assert.equal(localInstant(date, 390).toISOString(), '2030-01-06T23:30:00.000Z');
  }],
  ['WB08 detects intersecting half-open intervals', () => {
    assert.equal(overlaps({ start: new Date(0), end: new Date(1000) }, { start: new Date(999), end: new Date(2000) }), true);
  }],
  ['WB09 allows adjacent half-open intervals', () => {
    assert.equal(overlaps({ start: new Date(0), end: new Date(1000) }, { start: new Date(1000), end: new Date(2000) }), false);
  }],
  ['WB10 accepts an operating-hour range and returns UTC instants', () => {
    const value = selectionTimes(date, '06:00', '07:00', future);
    assert.equal(value.start, 360);
    assert.equal(value.end, 420);
    assert.equal(value.startsAt.toISOString(), '2030-01-06T23:00:00.000Z');
  }],
  ['WB11 rejects a booking that starts at the current instant', () => {
    assert.throws(() => selectionTimes(date, '06:00', '06:30', localInstant(date, 360)));
  }],
  ['WB12 expands one hourly range to two canonical half-hour slots', () => {
    assert.deepEqual(normalizeSelection(base), [
      { courtId: 1, date, from: '07:00' },
      { courtId: 1, date, from: '07:30' },
    ]);
  }],
  ['WB13 sorts multi-court slots independent of input order', () => {
    const value = normalizeSelection({ slots: [
      { courtId: 2, date, from: '08:00' },
      { courtId: 1, date, from: '08:30' },
      { courtId: 1, date, from: '08:00' },
    ] });
    assert.deepEqual(value.map((slot) => `${slot.courtId}:${slot.from}`), ['1:08:00', '1:08:30', '2:08:00']);
  }],
  ['WB14 rejects duplicate booking slots', () => assert.throws(() => normalizeSelection({ slots: [
    { courtId: 1, date, from: '07:00' }, { courtId: 1, date, from: '07:00' },
  ] }))],
  ['WB15 rejects invalid calendar dates', () => assert.throws(() => normalizeSelection({ ...base, date: '2030-02-30' }))],
  ['WB16 rejects recurring bookings shorter than 30 days', () => assert.throws(() => normalizeSelection({ ...base, recurringDays: 29 }))],
  ['WB17 rejects recurring bookings longer than 90 days', () => assert.throws(() => normalizeSelection({ ...base, recurringDays: 91 }))],
  ['WB18 requires recurring mode when weekdays are supplied', () => assert.throws(() => normalizeSelection({ ...base, weekdays: [1] }))],
  ['WB19 requires the start day to be selected in recurring weekdays', () => assert.throws(() => normalizeSelection({ ...base, recurringDays: 30, weekdays: [2] }))],
  ['WB20 recurring weekday selection omits non-selected days', () => {
    const value = normalizeSelection({ ...base, recurringDays: 30, weekdays: [1] });
    assert(value.length > 0);
    assert(value.every((slot) => new Date(`${slot.date}T00:00:00Z`).getUTCDay() === 1));
  }],
  ['WB21 recurring rules include both start and end calendar days', () => {
    const rule = recurringRule(date, 30);
    assert.equal(rule.ngayBatDau.toISOString().slice(0, 10), date);
    assert.equal(rule.ngayKetThuc.toISOString().slice(0, 10), '2030-02-05');
  }],
  ['WB22 rejects mixing a slot list with a recurring range', () => assert.throws(() => normalizeSelection({
    ...base, recurringDays: 30, slots: [{ courtId: 1, date, from: '07:00' }],
  }))],
  ['WB23 rejects more than 200 casual slots', () => {
    const slots = Array.from({ length: 201 }, (_, index) => ({
      courtId: 1,
      date: new Date(Date.parse(`${date}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10),
      from: '07:00',
    }));
    assert.throws(() => normalizeSelection({ slots }));
  }],
  ['WB24 merges adjacent periods with the same weekday price', () => {
    const periods = resolvePrices([weekday([6], [8], 60000)], new Date(`${date}T00:00:00Z`));
    assert.deepEqual(periods.filter((period) => period.source !== 'missing'), [
      { from: '06:00', to: '08:00', hourlyRate: '60000.00', blockPrice: '30000.00', source: 'weekday' },
    ]);
  }],
  ['WB25 a date-specific price overrides the weekday price only in its interval', () => {
    const periods = resolvePrices([weekday([18], [20], 100000), specific([19], [20], 120000)], new Date(`${date}T00:00:00Z`));
    assert.deepEqual(periods.filter((period) => period.from >= '18:00' && period.from < '20:00').map((period) => [period.from, period.to, period.hourlyRate, period.source]), [
      ['18:00', '19:00', '100000.00', 'weekday'],
      ['19:00', '20:00', '120000.00', 'date'],
    ]);
  }],
  ['WB26 overlapping rules for the same applicable day are rejected', () => {
    assert.throws(() => resolvePrices([weekday([18], [20], 100000), weekday([19], [21], 110000)], new Date(`${date}T00:00:00Z`)));
  }],
];

test('26 white-box cases for booking time, selection and pricing', async (t) => {
  assert.equal(cases.length, 26);
  for (const [name, run] of cases) await t.test(name, run);
});
