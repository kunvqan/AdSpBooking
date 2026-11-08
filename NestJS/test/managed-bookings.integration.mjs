import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { BookingClock } from '../dist/bookings/scheduling/booking-clock.js';
import { bookingFixture } from './booking-fixture.mjs';

test('managed booking reads and cancellation decisions are scoped to assigned venues', async (t) => {
  const f = await bookingFixture();
  const { prisma } = f;
  const venueId = f.venue.maCumSan;
  const path = `/management/venues/${venueId}/bookings`;
  let otherVenue;
  let foreignOrder;
  try {
    otherVenue = await prisma.cumSan.create({
      data: { tenCumSan: `${f.tag}-foreign`, diaChi: 'Cụm sân kiểm thử khác' },
    });
    const foreignCourt = await prisma.san.create({
      data: {
        maCumSan: otherVenue.maCumSan,
        tenSan: 'Sân khác',
        trangThai: 'ACTIVE',
      },
    });
    const otherPath = `/management/venues/${otherVenue.maCumSan}/bookings`;
    async function manager(role, assignedVenue) {
      const user = await prisma.taiKhoan.create({
        data: {
          hoTen: `Kiểm thử ${role}`,
          email: `${f.tag}-${role}-${assignedVenue ?? 'global'}@example.invalid`,
          matKhauHash: f.users[0].matKhauHash,
          ngayXacThucEmail: new Date(),
          vaiTro: role,
        },
      });
      f.ids.push(user.maTaiKhoan);
      if (assignedVenue)
        await prisma.taiKhoanCumSan.create({
          data: { maTaiKhoan: user.maTaiKhoan, maCumSan: assignedVenue },
        });
      return f.agent(user);
    }

    const owner = await manager('OWNER', venueId);
    const staff = await manager('STAFF', venueId);
    const otherStaff = await manager('STAFF', otherVenue.maCumSan);
    const admin = await manager('ADMIN');
    const guest = await f.agent();
    const customer = await f.agent(f.users[0]);
    const early = new Date(`${f.date}T06:00:00+07:00`);
    const nextDay = new Date(early.getTime() + 86_400_000);
    const start = new Date(Date.now() + 600_000);
    const past = new Date(Date.now() - 60_000);

    function createOrder(
      slots,
      { accountId, status = 'CONFIRMED', expires = start } = {},
    ) {
      return prisma.donDat.create({
        data: {
          maTaiKhoan: accountId,
          tenLienHe: f.contact.contactName,
          soDienThoaiLienHe: f.contact.contactPhone,
          emailLienHe: f.contact.contactEmail,
          trangThai: status,
          tongTien: slots.length * 30000,
          hanGiuCho: expires,
          ngayTao: past,
          khoaYeuCauHash: randomBytes(32).toString('hex'),
          noiDungYeuCauHash: randomBytes(32).toString('hex'),
          maTraCuuHash: randomBytes(32).toString('hex'),
          chiTietDatSan: {
            create: slots.map(([court, time]) => ({
              maSan: court.maSan,
              batDau: time,
              ketThuc: new Date(time.getTime() + 1_800_000),
              donGiaGio: 60000,
              thanhTien: 30000,
            })),
          },
        },
      });
    }

    const multi = await createOrder(
      [
        [f.courts[0], early],
        [f.courts[1], nextDay],
      ],
      {
        accountId: f.users[0].maTaiKhoan,
      },
    );
    const guestOrder = await createOrder([[f.courts[1], nextDay]], {
      status: 'PENDING_PAYMENT',
    });
    const expired = await createOrder([[f.courts[0], nextDay]], {
      status: 'PENDING_PAYMENT',
      expires: past,
    });
    foreignOrder = await createOrder([[foreignCourt, early]]);
    await prisma.thanhToan.create({
      data: {
        maDon: expired.maDon,
        maYeuCau: `${f.tag}-review`,
        khoaYeuCauHash: randomBytes(32).toString('hex'),
        congThanhToan: 'VNPAY',
        soTien: 30000,
        trangThai: 'SUCCEEDED',
        trangThaiXuLy: 'NEEDS_REVIEW',
        thoiDiem: new Date(),
        hanThanhToan: past,
        urlThanhToan: 'https://example.invalid/private-payment-link',
      },
    });

    await t.test(
      'both assigned roles see Guest and account orders, with separate payment and booking states',
      async () => {
        for (const actor of [owner, staff]) {
          const list = await actor.get(path);
          assert.equal(list.status, 200);
          assert.match(list.headers['cache-control'], /no-store/);
          assert.deepEqual(
            list.body.items.map(({ id }) => id),
            [expired.maDon, guestOrder.maDon, multi.maDon],
          );
          assert.deepEqual(
            list.body.items.map(({ isGuest }) => isGuest),
            [true, true, false],
          );
          assert.equal(list.body.items[0].status, 'EXPIRED');
          assert.equal(list.body.items[0].paymentStatus, 'NEEDS_REVIEW');
          assert(!JSON.stringify(list.body).includes(f.contact.contactEmail));
          const guestDetail = await actor.get(`${path}/${guestOrder.maDon}`);
          assert.equal(guestDetail.status, 200);
          assert.equal(guestDetail.body.contact.email, f.contact.contactEmail);
          const detail = await actor.get(`${path}/${multi.maDon}`);
          assert.equal(detail.status, 200);
          assert.equal(detail.body.slots.length, 2);
          assert.equal(detail.body.total, '60000.00');
          assert.deepEqual(
            detail.body.slots.map((slot) => slot.startsAt),
            [early.toISOString(), nextDay.toISOString()],
          );
          const payment = await actor.get(`${path}/${expired.maDon}`);
          assert.equal(payment.body.payments[0].status, 'SUCCEEDED');
          assert.equal(payment.body.payments[0].needsReview, true);
          assert(
            !JSON.stringify(payment.body).includes('private-payment-link'),
          );
          assert(!JSON.stringify(payment.body).includes(expired.maTraCuuHash));
        }
      },
    );

    await t.test(
      'API rejects other roles and direct links to another venue or order',
      async () => {
        for (const [actor, status] of [
          [guest, 401],
          [customer, 403],
          [admin, 403],
        ]) {
          assert.equal((await actor.get(path)).status, status);
          assert.equal(
            (await actor.get(`${path}/${multi.maDon}`)).status,
            status,
          );
        }
        assert.equal((await owner.get(otherPath)).status, 403);
        assert.equal(
          (await staff.get(`${otherPath}/${foreignOrder.maDon}`)).status,
          404,
        );
        assert.equal(
          (await owner.get(`${path}/${foreignOrder.maDon}`)).status,
          404,
        );
        assert.equal(
          (await otherStaff.get(`${path}/${multi.maDon}`)).status,
          404,
        );
        assert.deepEqual(
          (await otherStaff.get(otherPath)).body.items.map(({ id }) => id),
          [foreignOrder.maDon],
        );
      },
    );

    await t.test(
      'local play date and court match the same slot and expired holds filter correctly',
      async () => {
        const filter = await staff.get(
          `${path}?date=${f.date}&courtId=${f.courts[0].maSan}`,
        );
        assert.equal(filter.status, 200);
        assert.deepEqual(
          filter.body.items.map(({ id }) => id),
          [multi.maDon],
        );
        assert.equal(
          filter.body.items[0].firstSlot.startsAt,
          early.toISOString(),
        );
        assert.equal(filter.body.items[0].slotCount, 1);
        assert.equal(
          (
            await staff.get(
              `${path}?date=${f.date}&courtId=${f.courts[1].maSan}`,
            )
          ).body.total,
          0,
        );
        assert.deepEqual(
          (await staff.get(`${path}?status=EXPIRED`)).body.items.map(
            ({ id }) => id,
          ),
          [expired.maDon],
        );
        assert.deepEqual(
          (await staff.get(`${path}?status=PENDING_PAYMENT`)).body.items.map(
            ({ id }) => id,
          ),
          [guestOrder.maDon],
        );
        for (const query of [
          'date=2026-02-30',
          'status=UNKNOWN',
          'page=0',
          'page=1&page=2',
          `courtId=${foreignCourt.maSan}`,
        ])
          assert.equal(
            (await staff.get(`${path}?${query}`)).status,
            400,
            query,
          );
      },
    );

    await t.test(
      'pagination is stable and orders with slots outside the venue stay hidden',
      async () => {
        const crossVenue = await createOrder([
          [f.courts[0], early],
          [foreignCourt, nextDay],
        ]);
        assert.equal(
          (await owner.get(`${path}/${crossVenue.maDon}`)).status,
          404,
        );
        const created = [];
        for (let index = 0; index < 19; index++)
          created.push((await createOrder([[f.courts[0], early]])).maDon);
        const first = (await owner.get(path)).body;
        const second = (await owner.get(`${path}?page=2`)).body;
        assert.equal(first.total, 22);
        assert.equal(first.totalPages, 2);
        assert.deepEqual(
          first.items.map(({ id }) => id),
          [...created.reverse(), expired.maDon],
        );
        assert.deepEqual(
          second.items.map(({ id }) => id),
          [guestOrder.maDon, multi.maDon],
        );
      },
    );

    const accountId = f.users[0].maTaiKhoan;
    const send = (orderId) => `/bookings/${orderId}/cancellation`;
    const decide = (orderId) => `${path}/${orderId}/cancellation/decision`;

    await t.test(
      'only the signed-in owner of a confirmed future order can request cancellation',
      async () => {
        const otherCustomer = await f.agent(f.users[1]);
        const guestToken = randomBytes(32).toString('hex');
        const guestConfirmed = await createOrder([[f.courts[0], nextDay]]);
        await prisma.donDat.update({
          where: { maDon: guestConfirmed.maDon },
          data: {
            maTraCuuHash: createHash('sha256').update(guestToken).digest('hex'),
          },
        });
        const guestReceipt = await guest
          .get(`/bookings/${guestConfirmed.maDon}`)
          .set('X-Booking-Token', guestToken);
        assert.equal(guestReceipt.status, 200);
        assert.equal(guestReceipt.body.canRequestCancellation, false);
        await guest.post(send(guestConfirmed.maDon), { reason: 'Test' }, 401);
        await customer.post(
          send(guestConfirmed.maDon),
          { reason: 'Test' },
          404,
        );
        await otherCustomer.post(send(multi.maDon), { reason: 'Test' }, 404);
        await customer.post(send(multi.maDon), { reason: '   ' }, 400);

        const pending = await createOrder([[f.courts[0], nextDay]], {
          accountId,
          status: 'PENDING_PAYMENT',
        });
        await customer.post(send(pending.maDon), { reason: 'Test' }, 409);
        const partiallyPast = await createOrder(
          [
            [f.courts[0], past],
            [f.courts[1], nextDay],
          ],
          { accountId },
        );
        assert.equal(
          (await customer.get(`/bookings/${partiallyPast.maDon}`)).body
            .canRequestCancellation,
          false,
        );
        await customer.post(send(partiallyPast.maDon), { reason: 'Test' }, 409);
      },
    );

    await t.test(
      'one request and one decision win races, approval frees the whole order and preserves payment',
      async () => {
        const dateAt = (time) => new Date(`${f.date}T${time}:00+07:00`);
        const order = await createOrder(
          [
            [f.courts[0], dateAt('10:00')],
            [f.courts[1], dateAt('11:00')],
          ],
          { accountId },
        );
        const payment = await prisma.thanhToan.create({
          data: {
            maDon: order.maDon,
            maYeuCau: `${f.tag}-cancel`,
            khoaYeuCauHash: randomBytes(32).toString('hex'),
            congThanhToan: 'VNPAY',
            soTien: order.tongTien,
            trangThai: 'SUCCEEDED',
            trangThaiXuLy: 'APPLIED',
            thoiDiem: past,
            hanThanhToan: start,
          },
        });
        assert.equal(
          (await customer.get(`/bookings/${order.maDon}`)).body
            .canRequestCancellation,
          true,
        );
        const requests = await Promise.all([
          customer.post(
            send(order.maDon),
            { reason: 'Thay đổi kế hoạch' },
            null,
          ),
          customer.post(
            send(order.maDon),
            { reason: 'Thay đổi kế hoạch' },
            null,
          ),
        ]);
        assert.deepEqual(
          requests.map((result) => result.status).sort(),
          [201, 409],
        );
        const requestId = requests.find((result) => result.status === 201).body
          .id;
        for (const actor of [staff, owner]) {
          const list = await actor.get(`${path}?cancellation=PENDING`);
          assert.equal(list.status, 200);
          assert.deepEqual(
            list.body.items.map((item) => [item.id, item.cancellationStatus]),
            [[order.maDon, 'PENDING']],
          );
          const detail = await actor.get(`${path}/${order.maDon}`);
          assert.equal(detail.body.status, 'CONFIRMED');
          assert.equal(detail.body.cancellation.id, requestId);
          assert.equal(detail.body.canApproveCancellation, true);
        }
        await customer.post(decide(order.maDon), { decision: 'APPROVED' }, 403);
        await otherStaff.post(
          decide(order.maDon),
          { decision: 'APPROVED' },
          404,
        );
        await staff.post(
          `${otherPath}/${order.maDon}/cancellation/decision`,
          { decision: 'APPROVED' },
          404,
        );
        await staff.post(decide(order.maDon), { decision: 'PENDING' }, 400);
        const slotStates = async () => {
          const result = await guest.get(
            `/venues/${venueId}/availability?date=${f.date}`,
          );
          assert.equal(result.status, 200);
          return ['10:00', '11:00'].map(
            (from, index) =>
              result.body.courts
                .find((court) => court.id === f.courts[index].maSan)
                .slots.find((slot) => slot.from === from).state,
          );
        };
        assert.deepEqual(await slotStates(), ['BOOKED', 'BOOKED']);
        const decisions = await Promise.all([
          staff.post(
            decide(order.maDon),
            { decision: 'APPROVED', response: 'Staff duyệt' },
            null,
          ),
          owner.post(
            decide(order.maDon),
            { decision: 'APPROVED', response: 'Owner duyệt' },
            null,
          ),
        ]);
        assert.deepEqual(
          decisions.map((result) => result.status).sort(),
          [200, 409],
        );
        const winner = decisions.findIndex((result) => result.status === 200);
        const request = await prisma.yeuCauHuy.findUniqueOrThrow({
          where: { maYeuCauHuy: requestId },
        });
        assert.equal(
          request.maNguoiXuLy,
          (await [staff, owner][winner].get('/auth/me')).body.user.id,
        );
        assert.ok(request.ngayXuLy);
        const receipt = (await customer.get(`/bookings/${order.maDon}`)).body;
        assert.equal(receipt.status, 'CANCELLED');
        assert.equal(receipt.cancellation.status, 'APPROVED');
        assert.deepEqual(
          (await owner.get(`${path}?cancellation=PENDING`)).body.items,
          [],
        );
        assert.equal(
          receipt.cancellation.response,
          ['Staff duyệt', 'Owner duyệt'][winner],
        );
        assert.deepEqual(await slotStates(), ['AVAILABLE', 'AVAILABLE']);
        assert.deepEqual(
          await prisma.thanhToan.findUnique({
            where: { maThanhToan: payment.maThanhToan },
          }),
          payment,
        );
      },
    );

    await t.test(
      'cannot approve once first slot starts; rejection keeps the booking and cannot be resubmitted',
      async () => {
        const firstStart = new Date(`${f.date}T12:00:00+07:00`);
        const order = await createOrder(
          [
            [f.courts[0], firstStart],
            [f.courts[1], nextDay],
          ],
          { accountId },
        );
        await customer.post(
          send(order.maDon),
          { reason: 'Thay đổi kế hoạch' },
          201,
        );
        const clock = f.app.get(BookingClock);
        const now = clock.now;
        try {
          clock.now = () => firstStart;
          assert.equal(
            (await owner.get(`${path}/${order.maDon}`)).body
              .canApproveCancellation,
            false,
          );
          await owner.post(decide(order.maDon), { decision: 'APPROVED' }, 409);
          await staff.post(decide(order.maDon), {
            decision: 'REJECTED',
            response: 'Đã đến giờ chơi',
          });
        } finally {
          clock.now = now;
        }
        const receipt = (await customer.get(`/bookings/${order.maDon}`)).body;
        assert.equal(receipt.status, 'CONFIRMED');
        assert.equal(receipt.cancellation.status, 'REJECTED');
        assert.equal(receipt.cancellation.response, 'Đã đến giờ chơi');
        assert.equal(receipt.canRequestCancellation, false);
        const slots = await prisma.chiTietDatSan.findMany({
          where: { maDon: order.maDon },
        });
        assert.deepEqual(
          slots.map((slot) => slot.trangThai),
          ['ACTIVE', 'ACTIVE'],
        );
        await customer.post(send(order.maDon), { reason: 'Gửi lại' }, 409);
        await owner.post(decide(order.maDon), { decision: 'APPROVED' }, 409);
      },
    );
  } finally {
    await prisma.taiKhoanCumSan.deleteMany({
      where: { maTaiKhoan: { in: f.ids } },
    });
    if (foreignOrder) {
      await prisma.chiTietDatSan.deleteMany({
        where: { maDon: foreignOrder.maDon },
      });
      await prisma.donDat.delete({ where: { maDon: foreignOrder.maDon } });
    }
    // Fixture cleanup removes the cross-venue order through its fixture slot.
    if (otherVenue) {
      await prisma.chiTietDatSan.deleteMany({
        where: { san: { maCumSan: otherVenue.maCumSan } },
      });
      await prisma.san.deleteMany({ where: { maCumSan: otherVenue.maCumSan } });
      await prisma.cumSan.delete({ where: { maCumSan: otherVenue.maCumSan } });
    }
    await f.cleanup();
  }
});
