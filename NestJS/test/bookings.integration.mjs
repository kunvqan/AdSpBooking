import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

test('daily recurring bookings validate the full range and hold it as one order', async () => {
  const f = await bookingFixture();
  try {
    const guest = await f.agent(),
      customer = await f.agent(f.users[0]);
    const dateAt = (offset) =>
      new Date(Date.parse(f.date + 'T00:00:00Z') + offset * 86400000)
        .toISOString()
        .slice(0, 10);
    const selection = {
      courtId: f.courts[0].maSan,
      date: f.date,
      from: '18:00',
      to: '19:00',
    };
    const recurring = { ...selection, recurringDays: 30 };
    const { contactName, contactPhone } = f.contact;
    const payload = (selected, quote) => ({
      ...selected,
      contactName,
      contactPhone,
      quoteHash: quote.quoteHash,
      requestKey: randomUUID(),
    });
    await guest.post(
      '/bookings/quote',
      { ...recurring, recurringDays: 29 },
      400,
    );
    await guest.post(
      '/bookings/quote',
      { ...recurring, recurringDays: 91 },
      400,
    );
    await guest.post(
      '/bookings/quote',
      {
        ...recurring,
        slots: [{ courtId: selection.courtId, date: f.date, from: '18:00' }],
      },
      400,
    );
    const quote = (await guest.post('/bookings/quote', recurring)).body;
    assert.equal(quote.blocks.length, 60);
    assert.equal(quote.blocks.at(-1).date, dateAt(29));
    assert.equal(quote.originalTotal, '3020000.00');
    assert.equal(quote.total, '2718000.00');
    const longer = (
      await guest.post('/bookings/quote', { ...recurring, recurringDays: 31 })
    ).body;
    assert.equal(longer.blocks.at(-1).date, dateAt(30));
    assert.equal(longer.blocks.length, 62);

    const clash = { ...selection, date: dateAt(12) };
    const clashQuote = (await customer.post('/bookings/quote', clash)).body;
    const occupied = (
      await customer.post('/bookings', payload(clash, clashQuote), 201)
    ).body;
    assert.equal(occupied.contact.email, f.users[0].email);
    for (const response of [
      await guest.post('/bookings/quote', recurring, 409),
      await guest.post('/bookings', payload(recurring, quote), 409),
    ]) {
      assert.equal(response.body.code, 'SLOT_UNAVAILABLE');
      assert(
        response.body.message.includes(
          `${dateAt(12).split('-').reverse().join('/')} (18:00–19:00)`,
        ),
      );
    }
    assert.equal(
      await f.prisma.lichDatCoDinh.count({
        where: {
          donDat: { chiTietDatSan: { some: { maSan: selection.courtId } } },
        },
      }),
      0,
    );
    await customer.post(`/bookings/${occupied.id}/release`);
    await guest.post(
      '/bookings',
      { ...payload(recurring, quote), contactEmail: 'invalid' },
      400,
    );

    const body = payload(recurring, quote);
    const order = (await guest.post('/bookings', body, 201)).body;
    assert.equal(order.type, 'RECURRING');
    assert.equal(order.contact.email, null);
    assert.equal(order.total, quote.total);
    assert.equal(
      Date.parse(order.holdExpiresAt) - Date.parse(order.createdAt),
      600000,
    );
    assert(order.blocks.every((block) => block.discountRate === '0.1000'));
    assert.equal((await guest.post('/bookings', body, 201)).body.id, order.id);
    const row = await f.prisma.lichDatCoDinh.findUniqueOrThrow({
      where: { maDon: order.id },
    });
    assert.equal(row.ngayBatDau.toISOString().slice(0, 10), f.date);
    assert.equal(row.ngayKetThuc.toISOString().slice(0, 10), dateAt(29));
    assert.deepEqual(row.cacThu, [0, 1, 2, 3, 4, 5, 6]);
    await f.prisma.donDat.update({
      where: { maDon: order.id },
      data: { hanGiuCho: new Date(0) },
    });
    await f.service.expireDue();
    const retry = (await guest.post('/bookings', body, 201)).body;
    assert.equal(retry.status, 'EXPIRED');
    const accountOrder = (
      await customer.post('/bookings', payload(recurring, quote), 201)
    ).body;
    assert.equal(accountOrder.type, 'RECURRING');
    assert.equal(accountOrder.blocks.length, 60);
    assert.equal(accountOrder.contact.email, f.users[0].email);
  } finally {
    await f.cleanup();
  }
});

test('casual bookings with real MySQL/Redis and production HTTP middleware', async (t) => {
  const f = await bookingFixture();
  const selection = (
    from = '18:00',
    to = '19:00',
    courtId = f.courts[0].maSan,
  ) => ({ courtId, date: f.date, from, to });
  const quote = async (agent, value) =>
    (await agent.post('/bookings/quote', value)).body;
  const payload = (q, extra = {}) => ({
    courtId: q.courtId,
    date: q.date,
    from: q.from,
    to: q.to,
    ...f.contact,
    quoteHash: q.quoteHash,
    requestKey: randomUUID(),
    ...extra,
  });
  try {
    const guest = await f.agent(),
      stranger = await f.agent(),
      customer = await f.agent(f.users[0]),
      other = await f.agent(f.users[1]);
    let guestOrder, guestRequest;
    await t.test(
      'availability, Vietnamese timezone, malformed/past times, maintenance, pricing and request validation',
      async () => {
        const available = await guest.get(
          `/courts/${f.courts[0].maSan}/availability?date=${f.date}`,
        );
        assert.equal(available.status, 200);
        assert.equal(available.body.slots.length, 34);
        assert(available.body.slots.every((s) => s.state === 'AVAILABLE'));
        assert(
          !JSON.stringify(available.body).includes(f.contact.contactEmail),
        );
        await guest.post(
          '/bookings/quote',
          { ...selection(), date: '2026-02-30' },
          400,
        );
        await guest.post(
          '/bookings/quote',
          { ...selection(), date: '2020-01-01' },
          400,
        );
        await guest.post('/bookings/quote', selection('18:15', '19:00'), 400);
        await guest.post('/bookings/quote', selection('19:00', '18:00'), 400);
        await guest.post('/bookings/quote', selection('05:30', '06:00'), 400);
        await guest.post(
          '/bookings/quote',
          selection('18:00', '19:00', f.courts[2].maSan),
          409,
        );
        const q = await quote(guest, selection('15:30', '16:30'));
        assert.equal(q.total, '80000.00');
        assert.equal(q.blocks.length, 2);
        const special = await quote(guest, selection());
        assert.equal(special.total, '120000.00');
        await guest.post('/bookings', { ...payload(special), total: '1' }, 400);
        await guest.post(
          '/bookings',
          { ...payload(special), maTaiKhoan: f.users[1].maTaiKhoan },
          400,
        );
        assert.equal(
          (await guest.agent.post('/api/bookings').send(payload(special)))
            .status,
          403,
        );
      },
    );
    await t.test(
      'Guest hold, one request creates one order, opaque access, retry recovery and no payments',
      async () => {
        const q = await quote(guest, selection());
        const body = payload(q);
        guestRequest = body;
        guestOrder = (await guest.post('/bookings', body, 201)).body;
        assert.equal(guestOrder.status, 'PENDING_PAYMENT');
        assert.equal(guestOrder.isGuest, true);
        assert.equal(
          Date.parse(guestOrder.holdExpiresAt) -
            Date.parse(guestOrder.createdAt),
          600000,
        );
        assert.equal(
          guestOrder.startsAt,
          new Date(`${f.date}T18:00:00+07:00`).toISOString(),
        );
        assert.equal(guestOrder.blocks.length, 2);
        assert.match(guestOrder.guestAccessToken, /^[a-f0-9]{64}$/);
        const replay = (await guest.post('/bookings', body, 201)).body;
        assert.equal(replay.id, guestOrder.id);
        assert.equal(replay.holdExpiresAt, guestOrder.holdExpiresAt);
        assert.equal(replay.guestAccessToken, guestOrder.guestAccessToken);
        await guest.post(
          '/bookings',
          { ...body, contactName: 'Nội dung khác' },
          409,
        );
        assert.equal(
          (await stranger.get(`/bookings/${guestOrder.id}`)).status,
          404,
        );
        const permitted = await stranger
          .get(`/bookings/${guestOrder.id}`)
          .set('X-Booking-Token', guestOrder.guestAccessToken);
        assert.equal(permitted.status, 200);
        assert(!JSON.stringify(permitted.body).includes('Hash'));
        assert(!('guestAccessToken' in permitted.body));
        const row = await f.prisma.donDat.findUnique({
          where: { maDon: guestOrder.id },
        });
        assert.equal(row.maTaiKhoan, null);
        assert(row.maTraCuuHash !== guestOrder.guestAccessToken);
        assert.equal(
          await f.prisma.thanhToan.count({ where: { maDon: guestOrder.id } }),
          0,
        );
        const cacheKey = f.prefix + `adspbooking:hold:${guestOrder.id}`;
        assert(
          (await f.client.ttl(cacheKey)) > 0 &&
            (await f.client.ttl(cacheKey)) <= 600,
        );
        await f.client.del(cacheKey);
        const held = await stranger.get(
          `/courts/${f.courts[0].maSan}/availability?date=${f.date}`,
        );
        assert.equal(
          held.body.slots.find((s) => s.from === '18:00').state,
          'HELD',
        );
        const before = await quote(stranger, selection('17:00', '18:00'));
        const adjacent = (
          await stranger.post('/bookings', payload(before), 201)
        ).body;
        await stranger.post(`/bookings/${adjacent.id}/release`, {
          accessToken: adjacent.guestAccessToken,
        });
        await stranger.post(
          '/bookings/quote',
          selection('18:30', '19:30'),
          409,
        );
      },
    );
    await t.test(
      'registered account ownership, own history and release authorization',
      async () => {
        const q = await quote(customer, selection('20:00', '21:00'));
        const order = (await customer.post('/bookings', payload(q), 201)).body;
        assert.equal(order.isGuest, false);
        assert(!('guestAccessToken' in order));
        assert.equal((await other.get(`/bookings/${order.id}`)).status, 404);
        assert.equal((await guest.get(`/bookings/${order.id}`)).status, 404);
        await other.post(`/bookings/${order.id}/release`, {}, 404);
        const mine = await customer.get('/me/bookings');
        assert(mine.body.items.some((o) => o.id === order.id));
        assert(
          !(await other.get('/me/bookings')).body.items.some(
            (o) => o.id === order.id,
          ),
        );
        assert.equal((await guest.get('/me/bookings')).status, 401);
        const released = (await customer.post(`/bookings/${order.id}/release`))
          .body;
        assert.equal(released.status, 'RELEASED');
        assert.equal(
          (await customer.post(`/bookings/${order.id}/release`)).body.status,
          'RELEASED',
        );
      },
    );
    await t.test(
      'parallel customers cannot double book; parallel duplicate requests return one order',
      async () => {
        const agents = await Promise.all(
          Array.from({ length: 5 }, () => f.agent()),
        );
        const q = await quote(agents[0], selection('10:00', '11:00'));
        const results = await Promise.all(
          agents.map((a) => a.post('/bookings', payload(q), null)),
        );
        assert.equal(results.filter((r) => r.status === 201).length, 1);
        assert.equal(results.filter((r) => r.status === 409).length, 4);
        const heldRows = await f.prisma.donDat.findMany({
          where: {
            chiTietDatSan: {
              some: {
                maSan: q.courtId,
                batDau: new Date(`${f.date}T10:00:00+07:00`),
              },
            },
          },
        });
        assert.equal(heldRows.length, 1);
        assert(results.length === 5);
        const repeat = await f.agent(),
          repeatQuote = await quote(repeat, selection('11:00', '12:00')),
          body = payload(repeatQuote);
        const duplicates = await Promise.all([
          repeat.post('/bookings', body, 201),
          repeat.post('/bookings', body, 201),
          repeat.post('/bookings', body, 201),
        ]);
        assert(duplicates.every((r) => r.body.id === duplicates[0].body.id));
      },
    );
    await t.test(
      'price changes require a new quote; missing prices cannot be booked',
      async () => {
        const q = await quote(stranger, selection('19:00', '20:00'));
        await f.prisma.bangGia.update({
          where: { maBangGia: f.specialPrice.maBangGia },
          data: { donGiaGio: 130000 },
        });
        await stranger.post('/bookings', payload(q), 409);
        await f.prisma.bangGia.update({
          where: { maBangGia: f.specialPrice.maBangGia },
          data: { donGiaGio: 120000 },
        });
        const missing = await f.prisma.san.create({
          data: {
            maCumSan: f.venue.maCumSan,
            tenSan: 'Chưa có giá',
            trangThai: 'ACTIVE',
          },
        });
        await stranger.post(
          '/bookings/quote',
          selection('18:00', '19:00', missing.maSan),
          409,
        );
      },
    );
    await t.test(
      'expiry frees a slot even with stale Redis metadata, and old retries never extend holds',
      async () => {
        await f.prisma.donDat.update({
          where: { maDon: guestOrder.id },
          data: { hanGiuCho: new Date(Date.now() - 2000) },
        });
        const available = await stranger.get(
          `/courts/${f.courts[0].maSan}/availability?date=${f.date}`,
        );
        assert.equal(
          available.body.slots.find((s) => s.from === '18:00').state,
          'AVAILABLE',
        );
        await f.service.expireDue();
        assert.equal(
          (
            await f.prisma.donDat.findUnique({
              where: { maDon: guestOrder.id },
            })
          ).trangThai,
          'EXPIRED',
        );
        const q = await quote(stranger, selection());
        const next = (await stranger.post('/bookings', payload(q), 201)).body;
        assert(next.id !== guestOrder.id);
        const old = await guest
          .get(`/bookings/${guestOrder.id}`)
          .set('X-Booking-Token', guestOrder.guestAccessToken);
        assert.equal(old.body.status, 'EXPIRED');
        const retry = (await guest.post('/bookings', guestRequest, 201)).body;
        assert.equal(retry.id, guestOrder.id);
        assert.equal(retry.status, 'EXPIRED');
        assert(Date.parse(retry.holdExpiresAt) < Date.now());
        await stranger.post(`/bookings/${next.id}/release`, {
          accessToken: next.guestAccessToken,
        });
        assert.equal(
          (await f.prisma.donDat.findUnique({ where: { maDon: next.id } }))
            .trangThai,
          'RELEASED',
        );
      },
    );
    await t.test(
      'a Redis hold-cache failure never hides an already committed booking',
      async () => {
        const q = await quote(stranger, selection('12:00', '13:00'));
        const read = f.redis.read;
        f.redis.read = async () => {
          throw new Error('Simulated cache failure');
        };
        try {
          const order = (await stranger.post('/bookings', payload(q), 201))
            .body;
          assert.equal(order.status, 'PENDING_PAYMENT');
          assert.equal(
            await f.prisma.donDat.count({ where: { maDon: order.id } }),
            1,
          );
        } finally {
          f.redis.read = read;
        }
      },
    );
    await t.test(
      'multi-court carts preserve gaps, reject duplicate cells and commit atomically',
      async () => {
        const slots = [
          { courtId: f.courts[0].maSan, date: f.date, from: '07:00' },
          { courtId: f.courts[0].maSan, date: f.date, from: '08:00' },
          { courtId: f.courts[1].maSan, date: f.date, from: '07:00' },
        ];
        const q = await quote(guest, { slots });
        assert.equal(q.total, '90000.00');
        assert.equal(q.totalMinutes, 90);
        assert.equal(q.courtCount, 2);
        const body = {
          slots,
          ...f.contact,
          quoteHash: q.quoteHash,
          requestKey: randomUUID(),
        };
        const order = (await guest.post('/bookings', body, 201)).body;
        assert.equal(order.blocks.length, 3);
        assert.equal(order.courtCount, 2);
        const retry = (
          await guest.post(
            '/bookings',
            { ...body, slots: [...slots].reverse() },
            201,
          )
        ).body;
        assert.equal(retry.id, order.id);
        await guest.post(
          '/bookings/quote',
          { slots: [slots[0], slots[0]] },
          400,
        );
        await guest.post('/bookings/quote', { slots: [] }, 400);
        const calendar = (
          await guest.get(
            `/venues/${f.venue.maCumSan}/availability?date=${f.date}`,
          )
        ).body;
        assert.equal(calendar.courts.length, 4);
        assert.equal(
          calendar.courts
            .find((c) => c.id === f.courts[0].maSan)
            .slots.find((s) => s.from === '07:30').state,
          'AVAILABLE',
        );
        const contested = [
          { courtId: f.courts[0].maSan, date: f.date, from: '09:00' },
          { courtId: f.courts[1].maSan, date: f.date, from: '09:00' },
        ];
        const cartQuote = await quote(guest, { slots: contested });
        const blockerQuote = await quote(
          stranger,
          selection('09:00', '09:30', f.courts[1].maSan),
        );
        const blocker = (
          await stranger.post('/bookings', payload(blockerQuote), 201)
        ).body;
        await guest.post(
          '/bookings',
          {
            slots: contested,
            ...f.contact,
            quoteHash: cartQuote.quoteHash,
            requestKey: randomUUID(),
          },
          409,
        );
        assert.equal(
          await f.prisma.chiTietDatSan.count({
            where: {
              maSan: f.courts[0].maSan,
              batDau: new Date(`${f.date}T09:00:00+07:00`),
            },
          }),
          0,
        );
        await stranger.post(`/bookings/${blocker.id}/release`, {
          accessToken: blocker.guestAccessToken,
        });
        await guest.post(`/bookings/${order.id}/release`, {
          accessToken: order.guestAccessToken,
        });
        const otherDate = new Date(Date.parse(f.date + 'T00:00:00Z') + 86400000)
          .toISOString()
          .slice(0, 10);
        const days = [
          { courtId: f.courts[0].maSan, date: f.date, from: '06:00' },
          { courtId: f.courts[1].maSan, date: otherDate, from: '06:00' },
        ];
        const daysQuote = await quote(guest, { slots: days });
        const daysOrder = (
          await guest.post(
            '/bookings',
            {
              slots: days,
              ...f.contact,
              quoteHash: daysQuote.quoteHash,
              requestKey: randomUUID(),
            },
            201,
          )
        ).body;
        assert.equal(daysOrder.blocks.length, 2);
        assert.equal(daysOrder.totalMinutes, 60);
      },
    );
  } finally {
    await f.cleanup();
  }
});
