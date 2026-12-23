import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

test('12 black-box cases for the booking HTTP API', async (t) => {
  const f = await bookingFixture();
  try {
    const guest = await f.agent();
    const slot = (from, courtId = f.courts[0].maSan) => ({ courtId, date: f.date, from });
    const quote = async (selection) => (await guest.post('/bookings/quote', selection)).body;
    const create = async (selection, priced, key = randomUUID(), expected = 201) => guest.post('/bookings', {
      ...selection,
      ...f.contact,
      quoteHash: priced.quoteHash,
      requestKey: key,
    }, expected);

    await t.test('BB01 availability lists 34 half-hour slots for an active court', async () => {
      const response = await guest.get(`/courts/${f.courts[0].maSan}/availability?date=${f.date}`);
      assert.equal(response.status, 200);
      assert.equal(response.body.slots.length, 34);
      assert(response.body.slots.every((item) => item.state === 'AVAILABLE'));
    });
    await t.test('BB02 a one-hour quote returns two blocks and the correct price', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('07:00'), to: '08:00' });
      assert.equal(response.status, 200);
      assert.equal(response.body.blocks.length, 2);
      assert.equal(response.body.total, '60000.00');
    });
    await t.test('BB03 invalid calendar dates are rejected with HTTP 400', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('07:00'), date: '2030-02-30', to: '07:30' }, 400);
      assert.equal(response.status, 400);
    });
    await t.test('BB04 off-grid quarter-hour starts are rejected', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('07:15'), to: '08:00' }, 400);
      assert.equal(response.status, 400);
    });
    await t.test('BB05 a range outside venue operating hours is rejected', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('05:30'), to: '06:00' }, 400);
      assert.equal(response.status, 400);
    });
    await t.test('BB06 courts under maintenance cannot be quoted', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('07:00', f.courts[2].maSan), to: '07:30' }, 409);
      assert.match(response.body.message, /bảo trì|ngừng hoạt động/i);
    });
    await t.test('BB07 date-specific pricing is applied to its configured period', async () => {
      const response = await guest.post('/bookings/quote', { ...slot('18:00'), to: '19:00' });
      assert.equal(response.body.total, '120000.00');
      assert(response.body.blocks.every((item) => item.hourlyRate === '120000.00'));
    });
    let order;
    await t.test('BB08 Guest checkout creates a pending hold with a protected lookup token', async () => {
      const selection = { ...slot('08:00'), to: '08:30' };
      const priced = await quote(selection);
      const response = await create(selection, priced);
      assert.equal(response.status, 201);
      order = response.body;
      assert.equal(order.status, 'PENDING_PAYMENT');
      assert.equal(Date.parse(order.holdExpiresAt) - Date.parse(order.createdAt), 600000);
      assert.match(order.guestAccessToken, /^[a-f0-9]{64}$/);
    });
    await t.test('BB09 replaying an identical request returns the same order', async () => {
      const selection = { ...slot('08:30'), to: '09:00' };
      const priced = await quote(selection);
      const key = randomUUID();
      const first = await create(selection, priced, key);
      const retry = await create(selection, priced, key);
      assert.equal(retry.body.id, first.body.id);
      assert.equal(retry.body.guestAccessToken, first.body.guestAccessToken);
    });
    await t.test('BB10 duplicate cells in a cart are rejected', async () => {
      const value = slot('10:00');
      const response = await guest.post('/bookings/quote', { slots: [value, value] }, 400);
      assert.equal(response.status, 400);
    });
    await t.test('BB11 an occupied slot rejects a second order with HTTP 409', async () => {
      const selection = { ...slot('11:00'), to: '11:30' };
      const priced = await quote(selection);
      const first = await create(selection, priced);
      assert.equal(first.status, 201);
      const second = await create(selection, priced, randomUUID(), 409);
      assert.equal(second.body.code, 'SLOT_UNAVAILABLE');
    });
    await t.test('BB12 releasing a Guest hold makes its slot available again', async () => {
      const response = await guest.post(`/bookings/${order.id}/release`, { accessToken: order.guestAccessToken });
      assert.equal(response.body.status, 'RELEASED');
      const calendar = await guest.get(`/courts/${f.courts[0].maSan}/availability?date=${f.date}`);
      assert.equal(calendar.body.slots.find((item) => item.from === '08:00').state, 'AVAILABLE');
    });
  } finally {
    await f.cleanup();
  }
});
