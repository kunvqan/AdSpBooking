import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

test('only the owner can move a confirmed booking to an available schedule of the same price', async (t) => {
  const f = await bookingFixture();
  try {
    const owner = await f.agent(f.users[0]);
    const other = await f.agent(f.users[1]);
    const guest = await f.agent();
    const [courtA, courtB] = f.courts.map((court) => court.maSan);
    const dateAt = (offset) =>
      new Date(Date.parse(f.date + 'T00:00:00Z') + offset * 86400000)
        .toISOString()
        .slice(0, 10);
    const create = async (client, selection, confirmed = true) => {
      const quote = await client.post('/bookings/quote', selection);
      const order = (
        await client.post(
          '/bookings',
          {
            ...selection,
            ...f.contact,
            quoteHash: quote.body.quoteHash,
            requestKey: randomUUID(),
          },
          201,
        )
      ).body;
      if (confirmed)
        await f.prisma.donDat.update({
          where: { maDon: order.id },
          data: { trangThai: 'CONFIRMED' },
        });
      return order;
    };
    const range = (courtId, from, to, date = f.date) => ({
      courtId,
      date,
      from,
      to,
    });
    const read = async (client, id) =>
      (await client.get('/bookings/' + id)).body;
    const preview = async (client, id, body, status = 200) =>
      (await client.post('/bookings/' + id + '/reschedule/quote', body, status))
        .body;
    const confirm = async (client, id, body, quote, status = 200) =>
      (
        await client.post(
          '/bookings/' + id + '/reschedule',
          {
            ...body,
            quoteHash: quote.quoteHash,
          },
          status,
        )
      ).body;
    const state = async (courtId, date, from) => {
      const response = await guest.get(
        `/courts/${courtId}/availability?date=${date}`,
      );
      return response.body.slots.find((slot) => slot.from === from).state;
    };

    await t.test(
      'Guest, unrelated account, unconfirmed order, and pending cancellation are rejected',
      async () => {
        const guestOrder = await create(guest, range(courtA, '07:00', '07:30'));
        const guestReceipt = await guest
          .get('/bookings/' + guestOrder.id)
          .set('X-Booking-Token', guestOrder.guestAccessToken);
        assert.equal(guestReceipt.body.canReschedule, false);
        const body = {
          courtId: courtB,
          date: f.date,
          from: '07:00',
          blockIds: [guestOrder.blocks[0].id],
        };
        await preview(guest, guestOrder.id, body, 401);
        await preview(owner, guestOrder.id, body, 404);
        await confirm(
          guest,
          guestOrder.id,
          body,
          { quoteHash: '0'.repeat(64) },
          401,
        );

        const order = await create(
          owner,
          range(courtA, '07:30', '08:00'),
          false,
        );
        const change = { ...body, blockIds: [order.blocks[0].id] };
        assert.equal(order.canReschedule, false);
        await preview(owner, order.id, change, 409);
        await f.prisma.donDat.update({
          where: { maDon: order.id },
          data: { trangThai: 'CONFIRMED' },
        });
        assert.equal((await read(owner, order.id)).canReschedule, true);
        await preview(other, order.id, change, 404);
        const quote = await preview(owner, order.id, change);
        await confirm(other, order.id, change, quote, 404);
        await owner.post(
          '/bookings/' + order.id + '/cancellation',
          { reason: 'Kiểm thử yêu cầu hủy' },
          201,
        );
        assert.equal((await read(owner, order.id)).canReschedule, false);
        await confirm(owner, order.id, change, quote, 409);
      },
    );

    await t.test(
      'moves a selected contiguous part, keeps payment and records prior and new schedules',
      async () => {
        const order = await create(owner, {
          slots: [
            { courtId: courtA, date: f.date, from: '08:00' },
            { courtId: courtA, date: f.date, from: '08:30' },
            { courtId: courtA, date: f.date, from: '11:00' },
          ],
        });
        const pay = await f.prisma.thanhToan.create({
          data: {
            maDon: order.id,
            maYeuCau: randomUUID(),
            khoaYeuCauHash: randomUUID(),
            congThanhToan: 'VNPAY',
            soTien: order.total,
            trangThai: 'SUCCEEDED',
            trangThaiXuLy: 'APPLIED',
            hanThanhToan: new Date(order.holdExpiresAt),
          },
        });
        const change = {
          courtId: courtA,
          date: f.date,
          from: '08:30',
          blockIds: order.blocks.slice(0, 2).map((block) => block.id),
        };
        await preview(owner, order.id, { ...change, from: '08:00' }, 400);
        await preview(
          owner,
          order.id,
          { ...change, blockIds: [order.blocks[0].id, order.blocks[2].id] },
          400,
        );
        const clash = await preview(owner, order.id, { ...change, from: '11:00' }, 409);
        assert.equal(clash.code, 'SLOT_UNAVAILABLE');
        assert.ok(clash.message.includes('11:00–11:30'));
        assert.ok(!clash.message.includes('11:00–12:00'));
        const differentPrice = { ...change, from: '16:00' };
        const differentQuote = await preview(owner, order.id, differentPrice);
        assert.equal(differentQuote.canConfirm, false);
        await confirm(owner, order.id, differentPrice, differentQuote, 409);
        assert.equal(await state(courtA, f.date, '08:00'), 'BOOKED');

        const quote = await preview(owner, order.id, change);
        const newPrice = await f.prisma.bangGia.create({
          data: {
            maSan: courtA,
            ngayCuThe: new Date(f.date + 'T00:00:00Z'),
            gioBatDau: new Date('1970-01-01T09:00:00Z'),
            gioKetThuc: new Date('1970-01-01T09:30:00Z'),
            donGiaGio: 62000,
          },
        });
        await confirm(owner, order.id, change, quote, 409);
        assert.equal(await state(courtA, f.date, '08:00'), 'BOOKED');
        await f.prisma.bangGia.delete({
          where: { maBangGia: newPrice.maBangGia },
        });
        const moved = await confirm(owner, order.id, change, quote);
        assert.equal(moved.id, order.id);
        assert.equal(moved.status, 'CONFIRMED');
        assert.equal(moved.total, order.total);
        assert.deepEqual(
          moved.payments.map((payment) => payment.reference),
          [pay.maYeuCau],
        );
        assert.equal(moved.blocks[2].id, order.blocks[2].id);
        assert.equal(await state(courtA, f.date, '08:00'), 'AVAILABLE');
        assert.equal(await state(courtA, f.date, '09:00'), 'BOOKED');
        assert.equal(moved.rescheduleHistory.length, 1);
        assert.equal(
          moved.rescheduleHistory[0].previous.startsAt,
          order.blocks[0].startsAt,
        );
        assert.equal(
          moved.rescheduleHistory[0].next.startsAt,
          moved.blocks[0].startsAt,
        );
        await confirm(owner, order.id, change, quote, 409);

        const courtOnly = {
          ...change,
          courtId: courtB,
          blockIds: moved.blocks.slice(0, 2).map((block) => block.id),
        };
        const second = await confirm(
          owner,
          order.id,
          courtOnly,
          await preview(owner, order.id, courtOnly),
        );
        assert.equal(second.blocks[0].courtId, courtB);
        assert.equal(second.blocks[0].startsAt, moved.blocks[0].startsAt);
        assert.equal(second.rescheduleHistory.length, 2);

        const both = {
          ...courtOnly,
          courtId: courtA,
          date: dateAt(1),
          from: '10:00',
          blockIds: second.blocks.slice(0, 2).map((block) => block.id),
        };
        const third = await confirm(
          owner,
          order.id,
          both,
          await preview(owner, order.id, both),
        );
        assert.equal(third.rescheduleHistory[0].next.courtId, courtA);
        assert.deepEqual((await read(owner, order.id)).rescheduleHistory, third.rescheduleHistory);
        const list = (await owner.get('/me/bookings')).body;
        const listedOrder = list.items.find((item) => item.id === order.id);
        assert.ok(listedOrder);
        assert.ok(!Object.hasOwn(listedOrder, 'rescheduleHistory'));
        assert.equal(await state(courtA, dateAt(1), '10:00'), 'BOOKED');
        assert.equal(await state(courtB, f.date, '08:30'), 'AVAILABLE');
      },
    );

    await t.test(
      'a recurring conflict identifies the date and the complete series only moves together',
      async () => {
        const series = await create(owner, {
          ...range(courtA, '20:00', '21:00'),
          recurringDays: 30,
        });
        const change = { courtId: courtB, date: dateAt(1), from: '21:00' };
        const quote = await preview(owner, series.id, change);
        const firstOccupied = await create(
          other,
          range(courtB, '21:00', '21:30', dateAt(16)),
          false,
        );
        const secondOccupied = await create(
          other,
          range(courtB, '21:30', '22:00', dateAt(17)),
          false,
        );
        const clash = await confirm(owner, series.id, change, quote, 409);
        assert.equal(clash.code, 'SLOT_UNAVAILABLE');
        assert.ok(
          clash.message.includes(`${dateAt(16).split('-').reverse().join('/')} (21:00–21:30)`),
        );
        assert.ok(
          clash.message.includes(`${dateAt(17).split('-').reverse().join('/')} (21:30–22:00)`),
        );
        assert.ok(!clash.message.includes('21:00–22:00'));
        assert.equal(await state(courtA, dateAt(29), '20:00'), 'BOOKED');
        assert.equal(
          (await read(owner, series.id)).rescheduleHistory.length,
          0,
        );
        await other.post('/bookings/' + firstOccupied.id + '/release');
        await other.post('/bookings/' + secondOccupied.id + '/release');
        const moved = await confirm(owner, series.id, change, quote);
        assert.equal(moved.blocks.length, 60);
        assert(
          moved.blocks.every(
            (block) =>
              block.courtId === courtB && block.discountRate === '0.1000',
          ),
        );
        assert.equal(await state(courtA, f.date, '20:00'), 'AVAILABLE');
        assert.equal(await state(courtB, dateAt(30), '21:00'), 'BOOKED');
        const rule = await f.prisma.lichDatCoDinh.findUniqueOrThrow({
          where: { maDon: series.id },
        });
        assert.equal(rule.ngayBatDau.toISOString().slice(0, 10), dateAt(1));
        assert.equal(rule.ngayKetThuc.toISOString().slice(0, 10), dateAt(30));
        assert.equal(rule.gioBatDau.toISOString().slice(11, 16), '21:00');
        await f.prisma.chiTietDatSan.update({
          where: { maChiTiet: moved.blocks[0].id },
          data: { batDau: new Date(0), ketThuc: new Date(1800000) },
        });
        assert.equal((await read(owner, series.id)).canReschedule, false);
        await preview(owner, series.id, change, 409);
      },
    );

    await t.test(
      'a Mon/Wed/Fri series only holds selected sessions and shifts their spacing together',
      async () => {
        const offset = (8 - new Date(f.date).getUTCDay()) % 7;
        const monday = dateAt(offset);
        const selection = { ...range(courtA, '06:00', '07:00', monday), recurringDays: 30 };
        for (const weekdays of [[], [1, 1], [1, 7], ['1'], [3, 5]]) {
          await owner.post('/bookings/quote', { ...selection, weekdays }, 400);
        }
        const weekly = (await owner.post('/bookings/quote', { ...selection, weekdays: [1] })).body;
        assert.equal(weekly.blocks.length, 10);
        const quote = (await owner.post('/bookings/quote', { ...selection, weekdays: [1, 3, 5] })).body;
        const dates = [0, 2, 4, 7, 9, 11, 14, 16, 18, 21, 23, 25, 28];
        assert.deepEqual([...new Set(quote.blocks.map((block) => block.date))], dates.map((n) => dateAt(offset + n)));
        assert.equal(quote.total, '702000.00');
        const order = await create(owner, quote.recurring);
        assert.equal(order.blocks.length, 26);
        assert.equal(await state(courtA, dateAt(offset + 1), '06:00'), 'AVAILABLE');
        await owner.post('/bookings/quote', quote.recurring, 409);

        const change = { courtId: courtB, date: dateAt(offset + 1), from: '06:00' };
        const previewed = await preview(owner, order.id, change);
        assert.deepEqual(previewed.next.weekdays, [2, 4, 6]);
        const moved = await confirm(owner, order.id, change, previewed);
        assert.equal(moved.blocks.length, 26);
        const series = await f.prisma.lichDatCoDinh.findUniqueOrThrow({ where: { maDon: order.id } });
        assert.deepEqual(series.cacThu, [2, 4, 6]);
        assert.equal(series.ngayKetThuc.toISOString().slice(0, 10), dateAt(offset + 30));
        assert.equal(await state(courtB, dateAt(offset + 29), '06:00'), 'BOOKED');
        assert.equal(await state(courtB, dateAt(offset + 30), '06:00'), 'AVAILABLE');
      },
    );

    await t.test(
      'two concurrent moves cannot claim the same destination',
      async () => {
        const first = await create(owner, range(courtA, '14:00', '14:30'));
        const second = await create(other, range(courtB, '14:00', '14:30'));
        const body = { courtId: courtA, date: f.date, from: '14:30' };
        const a = { ...body, blockIds: [first.blocks[0].id] };
        const b = { ...body, blockIds: [second.blocks[0].id] };
        const [qa, qb] = await Promise.all([
          preview(owner, first.id, a),
          preview(other, second.id, b),
        ]);
        const results = await Promise.all([
          owner.post(
            '/bookings/' + first.id + '/reschedule',
            { ...a, quoteHash: qa.quoteHash },
            null,
          ),
          other.post(
            '/bookings/' + second.id + '/reschedule',
            { ...b, quoteHash: qb.quoteHash },
            null,
          ),
        ]);
        assert.deepEqual(
          results.map((result) => result.status).sort(),
          [200, 409],
        );
        const failedIndex = results.findIndex(
          (result) => result.status === 409,
        );
        const failed = [first, second][failedIndex];
        const receipt = await read([owner, other][failedIndex], failed.id);
        assert.equal(receipt.blocks[0].id, failed.blocks[0].id);
        assert.equal(receipt.rescheduleHistory.length, 0);
      },
    );
    await t.test('assigned staff can read the change history', async () => {
      const record = await f.prisma.lichSuDoiDatSan.findFirstOrThrow({
        where: { maNguoiDoi: f.users[0].maTaiKhoan },
        orderBy: { maLichSu: 'desc' },
      });
      const assignment = {
        maTaiKhoan: f.users[1].maTaiKhoan,
        maCumSan: f.venue.maCumSan,
      };
      await f.prisma.taiKhoan.update({
        where: { maTaiKhoan: assignment.maTaiKhoan },
        data: { vaiTro: 'STAFF' },
      });
      const staff = await f.agent(f.users[1]);
      const path = `/management/venues/${f.venue.maCumSan}/bookings/${record.maDon}`;
      assert.equal((await staff.get(path)).status, 404);
      await f.prisma.taiKhoanCumSan.create({ data: assignment });
      try {
        const response = await staff.get(path);
        assert.equal(response.status, 200);
        assert(
          response.body.rescheduleHistory.some(
            (item) => item.id === record.maLichSu,
          ),
        );
      } finally {
        await f.prisma.taiKhoanCumSan.delete({
          where: { maTaiKhoan_maCumSan: assignment },
        });
      }
    });
  } finally {
    await f.cleanup();
  }
});
