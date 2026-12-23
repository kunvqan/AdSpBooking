import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { bookingFixture } from './booking-fixture.mjs';

function percentile(values, fraction) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.max(0, Math.ceil(fraction * sorted.length) - 1)].toFixed(2));
}

test('three repeatable booking measurements: quote latency, create latency, same-slot contention', async () => {
  const f = await bookingFixture();
  try {
    const guest = await f.agent();
    const interval = (from) => ({ courtId: f.courts[0].maSan, date: f.date, from, to: `${String(Number(from.slice(0, 2)) + (from.endsWith(':30') ? 1 : 0)).padStart(2, '0')}:${from.endsWith(':30') ? '00' : '30'}` });
    const time = (offset) => {
      const minutes = 6 * 60 + offset * 30;
      return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    };
    const quoteTimes = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      const response = await guest.post('/bookings/quote', interval(time(i)));
      assert.equal(response.status, 200);
      quoteTimes.push(performance.now() - start);
    }

    const createTimes = [];
    for (let i = 0; i < 10; i++) {
      const selection = interval(time(i));
      const quote = (await guest.post('/bookings/quote', selection)).body;
      const start = performance.now();
      const response = await guest.post('/bookings', {
        ...selection,
        ...f.contact,
        quoteHash: quote.quoteHash,
        requestKey: randomUUID(),
      }, 201);
      assert.equal(response.status, 201);
      createTimes.push(performance.now() - start);
    }

    const contested = interval('12:00');
    const quote = (await guest.post('/bookings/quote', contested)).body;
    const contenders = await Promise.all(Array.from({ length: 8 }, () => f.agent()));
    const raceStarted = performance.now();
    const results = await Promise.all(contenders.map((agent) => agent.post('/bookings', {
      ...contested,
      ...f.contact,
      quoteHash: quote.quoteHash,
      requestKey: randomUUID(),
    }, null)));
    const contentionMs = performance.now() - raceStarted;
    const accepted = results.filter((response) => response.status === 201).length;
    const rejected = results.filter((response) => response.status === 409).length;
    assert.equal(accepted, 1);
    assert.equal(rejected, 7);

    const measurements = {
      generatedAt: new Date().toISOString(),
      environment: 'NestJS HTTP + isolated MySQL/Redis fixture; CI thresholds intentionally not set',
      measurements: [
        { id: 'M01', name: 'booking quote API latency', samples: quoteTimes.length, unit: 'ms', p50: percentile(quoteTimes, 0.5), p95: percentile(quoteTimes, 0.95) },
        { id: 'M02', name: 'booking create API latency', samples: createTimes.length, unit: 'ms', p50: percentile(createTimes, 0.5), p95: percentile(createTimes, 0.95) },
        { id: 'M03', name: 'same-slot contention', contenders: results.length, accepted, rejected, durationMs: Number(contentionMs.toFixed(2)) },
      ],
    };
    const output = resolve(process.cwd(), 'coverage', 'booking-measurements.json');
    mkdirSync(resolve(process.cwd(), 'coverage'), { recursive: true });
    writeFileSync(output, `${JSON.stringify(measurements, null, 2)}\n`);
    console.log(`BOOKING_MEASUREMENTS ${JSON.stringify(measurements)}`);
  } finally {
    await f.cleanup();
  }
});
