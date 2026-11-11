import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

test('assigned owners manage court status and pricing', async (t) => {
  const f = await bookingFixture();
  const maCumSan = f.venue.maCumSan;
  const [courtA, courtB] = f.courts.map((court) => court.maSan);
  const courtPath = `/management/venues/${maCumSan}/courts`;
  const pricePath = `${courtPath}/${courtB}/prices`;
  const setRole = (maTaiKhoan, vaiTro) =>
    f.prisma.taiKhoan.update({ where: { maTaiKhoan }, data: { vaiTro } });
  const assign = (maTaiKhoan) =>
    f.prisma.taiKhoanCumSan.create({ data: { maCumSan, maTaiKhoan } });

  try {
    await setRole(f.ids[0], 'OWNER');
    await assign(f.ids[0]);
    const owner = await f.agent(f.users[0]);
    const guest = await f.agent();
    const publicVenue = () => guest.get(`/venues/${maCumSan}`);
    const selection = {
      courtId: courtB,
      date: f.date,
      from: '09:00',
      to: '09:30',
    };
    const quote = (slot, expected = 200) =>
      guest.post('/bookings/quote', slot, expected);
    const hold = (slot, quoteHash, expected = 201) =>
      guest.post(
        '/bookings',
        { ...slot, ...f.contact, quoteHash, requestKey: randomUUID() },
        expected,
      );

    await t.test(
      'Guest, unassigned OWNER, STAFF and ADMIN cannot manage courts or pricing',
      async () => {
        const name = { name: 'Sân mới' };
        const price = {
          date: f.date,
          from: '08:00',
          to: '09:00',
          hourlyRate: '120000',
        };
        await guest.post(courtPath, name, 401);
        await setRole(f.ids[1], 'OWNER');
        const unassigned = await f.agent(f.users[1]);
        await unassigned.post(courtPath, name, 403);
        await unassigned.patch(
          `${courtPath}/${courtA}`,
          { ...name, status: 'ACTIVE' },
          403,
        );
        assert.equal((await unassigned.get(pricePath)).status, 403);
        await unassigned.post(pricePath, price, 403);
        await assign(f.ids[1]);
        for (const role of ['STAFF', 'ADMIN']) {
          await setRole(f.ids[1], role);
          const user = await f.agent(f.users[1]);
          await user.post(courtPath, name, 403);
          assert.equal((await user.get(pricePath)).status, 403);
        }
        await owner.delete(`${pricePath}/${f.specialPrice.maBangGia}`, 404);
      },
    );

    await t.test(
      'owners can add and rename a court and change its availability',
      async () => {
        const { body: court } = await owner.post(
          courtPath,
          { name: '  Sân mới  ' },
          201,
        );
        assert.equal(court.name, 'Sân mới');
        assert.equal(court.status, 'ACTIVE');
        const url = `${courtPath}/${court.id}`;
        await owner.patch(url, { name: 'Sân A', status: 'CLOSED' }, 400);
        for (const status of ['MAINTENANCE', 'INACTIVE', 'ACTIVE']) {
          await owner.patch(url, { name: 'Sân A', status });
          assert.deepEqual(
            (await publicVenue()).body.courts.find(({ id }) => id === court.id),
            { id: court.id, name: 'Sân A', status },
          );
        }
      },
    );

    await t.test(
      'separate edits preserve the latest name and status',
      async () => {
        const { body: court } = await owner.post(
          courtPath,
          { name: 'Sân ban đầu' },
          201,
        );
        const url = `${courtPath}/${court.id}`;
        const otherTab = await f.agent(f.users[0]);
        await otherTab.patch(url, { status: 'MAINTENANCE' });
        const { body: renamed } = await owner.patch(url, {
          name: '  Sân mới  ',
        });
        assert.deepEqual(renamed, {
          id: court.id,
          name: 'Sân mới',
          status: 'MAINTENANCE',
        });
        const { body: reopened } = await otherTab.patch(url, {
          status: 'ACTIVE',
        });
        assert.deepEqual(reopened, { ...renamed, status: 'ACTIVE' });

        await owner.patch(url, {}, 400);
        await owner.patch(url, { name: null, status: 'MAINTENANCE' }, 400);
        await owner.patch(url, { name: 'Sân khác', status: null }, 400);
      },
    );

    let order;
    await t.test(
      'a live hold or a future confirmed slot prevents closing a court',
      async () => {
        const { body: quoted } = await quote(selection);
        ({ body: order } = await hold(selection, quoted.quoteHash));
        const update = (status, expected) =>
          owner.patch(
            `${courtPath}/${courtB}`,
            { name: 'Sân B', status },
            expected,
          );
        await update('MAINTENANCE', 409);
        await f.prisma.donDat.update({
          where: { maDon: order.id },
          data: { trangThai: 'CONFIRMED' },
        });
        await update('INACTIVE', 409);
      },
    );

    await t.test(
      'date rules override weekday prices in their interval and preserve booked amounts',
      async () => {
        const price = {
          date: f.date,
          from: '09:00',
          to: '10:00',
          hourlyRate: '120000',
        };
        const weekday = new Date(f.date + 'T00:00:00Z').getUTCDay();
        await owner.post(pricePath, { ...price, weekday }, 400);
        await owner.post(pricePath, { ...price, date: '2026-02-30' }, 400);
        await owner.post(pricePath, { ...price, from: '05:30' }, 400);
        await owner.post(pricePath, { ...price, from: '09:15' }, 400);
        await owner.post(pricePath, { ...price, date: null, weekday }, 409);
        const race = await Promise.all([
          owner.post(pricePath, price, null),
          owner.post(pricePath, price, null),
        ]);
        assert.deepEqual(race.map(({ status }) => status).sort(), [201, 409]);
        const id = race.find(({ status }) => status === 201).body.id;
        await owner.post(
          pricePath,
          { ...price, from: '10:00', to: '10:30' },
          201,
        );
        const periods = async () =>
          (await guest.get(`/courts/${courtB}/prices?date=${f.date}`)).body
            .periods;
        const applied = (rows, time) =>
          rows.find(({ from, to }) => from <= time && time < to);
        const rules = await owner.get(pricePath);
        assert.equal(rules.status, 200);
        assert.equal(
          rules.body.find((rule) => rule.id === id).hourlyRate,
          '120000.00',
        );
        assert.equal(applied(await periods(), '08:30').hourlyRate, '60000.00');
        assert.equal(applied(await periods(), '09:30').hourlyRate, '120000.00');
        const nextSlot = { ...selection, from: '09:30', to: '10:00' };
        const { body: beforeEdit } = await quote(nextSlot);
        assert.equal(beforeEdit.total, '60000.00');
        await owner.patch(`${pricePath}/${id}`, {
          ...price,
          hourlyRate: '125000',
        });
        await hold(nextSlot, beforeEdit.quoteHash, 409);
        assert.equal((await quote(nextSlot)).body.total, '62500.00');
        const detail = await guest
          .get(`/bookings/${order.id}`)
          .set('X-Booking-Token', order.guestAccessToken);
        assert.equal(detail.status, 200);
        assert.equal(detail.body.total, '30000.00');
        await owner.delete(`${pricePath}/${id}`);
        assert.equal(applied(await periods(), '09:30').hourlyRate, '60000.00');
        await owner.post(
          pricePath,
          { ...price, from: '11:00', to: '12:30', hourlyRate: '9999999999' },
          201,
        );
        const tooExpensive = await quote(
          { ...selection, from: '11:00', to: '12:30' },
          400,
        );
        assert.match(tooExpensive.body.message, /Tổng tiền đơn vượt mức/);
      },
    );

    await t.test(
      'a court cannot be closed concurrently with a new hold on that court',
      async () => {
        const slot = { ...selection, courtId: courtA };
        const { body: quoted } = await quote(slot);
        const responses = await Promise.all([
          owner.patch(
            `${courtPath}/${courtA}`,
            { name: 'Sân A', status: 'MAINTENANCE' },
            null,
          ),
          hold(slot, quoted.quoteHash, null),
        ]);
        const [change, booking] = responses.map(({ status }) => status);
        assert(
          (change === 200 && booking === 409) ||
            (change === 409 && booking === 201),
          `unexpected status change=${change}, booking=${booking}`,
        );
      },
    );
  } finally {
    await f.prisma.taiKhoanCumSan.deleteMany({
      where: { maCumSan, maTaiKhoan: { in: f.ids } },
    });
    await f.cleanup();
  }
});
