import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';
import { BookingClock } from '../dist/bookings/scheduling/booking-clock.js';
import { VnpayQueryError } from '../dist/payments/vnpay.gateway.js';

const settings = {
  enabled: true,
  tmnCode: 'TESTCODE',
  hashSecret: 'integration-test-only-secret',
  paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  queryUrl: 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction',
  returnUrl: 'https://test.example/api/payments/vnpay/return',
  ipnUrl: 'https://test.example/api/payments/vnpay/ipn',
  resultUrl: 'http://localhost:5173/payments/result',
  version: '2.1.0',
  currency: 'VND',
  locale: 'vn',
  timeZone: 'Asia/Ho_Chi_Minh',
};
function date(value = new Date()) {
  return new Date(value.getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/[-:T]/g, '');
}
function signed(fields) {
  const query = new URLSearchParams(
    Object.keys(fields)
      .sort()
      .map((key) => [key, fields[key]]),
  ).toString();
  return (
    query +
    '&vnp_SecureHash=' +
    createHmac('sha512', settings.hashSecret).update(query).digest('hex')
  );
}

test('VNPay payment API uses real MySQL/Redis with isolated merchant credentials', async (t) => {
  const f = await bookingFixture({ paymentConfig: settings });
  try {
    const guest = await f.agent(),
      stranger = await f.agent(),
      customer = await f.agent(f.users[0]),
      other = await f.agent(f.users[1]);
    let cell = 0;
    const newOrder = async (agent, slots) => {
      const minutes = 6 * 60 + cell++ * 30;
      const from = `${Math.floor(minutes / 60)
        .toString()
        .padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      const selection = {
        slots: slots ?? [{ courtId: f.courts[0].maSan, date: f.date, from }],
      };
      const q = (await agent.post('/bookings/quote', selection)).body;
      return (
        await agent.post(
          '/bookings',
          {
            ...selection,
            ...f.contact,
            quoteHash: q.quoteHash,
            requestKey: randomUUID(),
          },
          201,
        )
      ).body;
    };
    const pay = (agent, order, requestKey = randomUUID()) =>
      agent.post(`/bookings/${order.id}/payments`, {
        provider: 'VNPAY',
        requestKey,
        ...(order.guestAccessToken
          ? { accessToken: order.guestAccessToken }
          : {}),
      });
    const detail = (agent, order) => {
      const req = agent.get(`/bookings/${order.id}`);
      return order.guestAccessToken
        ? req.set('X-Booking-Token', order.guestAccessToken)
        : req;
    };
    const fields = (payment, extra = {}) => ({
      vnp_TmnCode: settings.tmnCode,
      vnp_TxnRef: payment.reference,
      vnp_Amount: new URL(payment.paymentUrl).searchParams.get('vnp_Amount'),
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
      vnp_TransactionNo: String(
        100000000 + Math.floor(Math.random() * 100000000),
      ),
      vnp_PayDate: date(),
      ...extra,
    });
    const ipn = (data) => guest.get('/payments/vnpay/ipn?' + signed(data));
    t.beforeEach(async () => {
      for await (const keys of f.client.scanIterator({
        MATCH: f.prefix + 'adspbooking:limit:payment-*',
        COUNT: 100,
      }))
        if (keys.length) await f.client.del(keys);
    });

    await t.test(
      'one signed VNPay callback confirms all 30 daily slots of a Guest order',
      async () => {
        const selection = {
          courtId: f.courts[1].maSan,
          date: f.date,
          from: '22:00',
          to: '22:30',
          recurringDays: 30,
        };
        const quote = (await guest.post('/bookings/quote', selection)).body;
        const order = (
          await guest.post(
            '/bookings',
            {
              ...selection,
              contactName: f.contact.contactName,
              contactPhone: f.contact.contactPhone,
              quoteHash: quote.quoteHash,
              requestKey: randomUUID(),
            },
            201,
          )
        ).body;
        const payment = (await pay(guest, order)).body;
        assert.equal(
          new URL(payment.paymentUrl).searchParams.get('vnp_Amount'),
          '135000000',
        );
        assert.equal((await ipn(fields(payment))).body.RspCode, '00');
        const receipt = (await detail(guest, order)).body;
        assert.equal(receipt.status, 'CONFIRMED');
        assert.equal(receipt.blocks.length, 30);
        assert.equal(receipt.payments.length, 1);
        assert.equal(receipt.contact.email, null);
      },
    );

    await t.test(
      'Guest URL contains server amount and original deadline; concurrent requests reuse one attempt',
      async () => {
        const order = await newOrder(guest, [
          { courtId: f.courts[0].maSan, date: f.date, from: '20:00' },
          { courtId: f.courts[0].maSan, date: f.date, from: '21:00' },
          { courtId: f.courts[1].maSan, date: f.date, from: '20:00' },
        ]);
        const key = randomUUID();
        const attempts = await Promise.all([
          pay(guest, order, key),
          pay(guest, order, key),
          pay(guest, order),
        ]);
        assert(
          attempts.every(
            (r) => r.body.reference === attempts[0].body.reference,
          ),
        );
        const payment = attempts[0].body;
        const url = new URL(payment.paymentUrl);
        assert.equal(url.origin, 'https://sandbox.vnpayment.vn');
        assert.equal(
          url.searchParams.get('vnp_Amount'),
          String(Number(order.total) * 100),
        );
        assert.equal(
          url.searchParams.get('vnp_ExpireDate'),
          date(new Date(order.holdExpiresAt)),
        );
        assert.equal(payment.expiresAt, order.holdExpiresAt);
        assert(!payment.paymentUrl.includes(order.guestAccessToken));
        assert(!payment.paymentUrl.includes(f.contact.contactEmail));
        assert.equal(
          await f.prisma.thanhToan.count({ where: { maDon: order.id } }),
          1,
        );
        const row = await f.prisma.thanhToan.findFirst({
          where: { maDon: order.id },
        });
        assert.notEqual(row.khoaYeuCauHash, key);
        assert.equal((await detail(guest, order)).body.canRelease, false);
        await guest.post(
          `/bookings/${order.id}/release`,
          { accessToken: order.guestAccessToken },
          409,
        );
        const callback = fields(payment);
        assert.equal((await ipn(callback)).body.RspCode, '00');
        const receipt = (await detail(guest, order)).body;
        assert.equal(receipt.status, 'CONFIRMED');
        assert.equal(receipt.payments[0].processingStatus, 'APPLIED');
        assert(!JSON.stringify(receipt).includes('urlThanhToan'));
        assert(!JSON.stringify(receipt).includes('khoaYeuCauHash'));
        for (const courtId of [f.courts[0].maSan, f.courts[1].maSan]) {
          const calendar = (
            await guest.get(`/courts/${courtId}/availability?date=${f.date}`)
          ).body;
          assert.equal(
            calendar.slots.find((s) => s.from === '20:00').state,
            'BOOKED',
          );
        }
        const repeats = await Promise.all([
          ipn(callback),
          ipn(callback),
          ipn(callback),
        ]);
        assert(repeats.every((r) => r.body.RspCode === '02'));
        await f.service.expireDue();
        assert.equal((await detail(guest, order)).body.status, 'CONFIRMED');
      },
    );

    for (const [role, user] of [
      ['Guest', undefined],
      ['Customer', f.users[0]],
    ]) {
      await t.test(
        `${role} resumes the same URL in a new session without extending either deadline`,
        async () => {
          const firstSession = await f.agent(user);
          const order = await newOrder(firstSession);
          const first = (await pay(firstSession, order)).body;
          const originalRow = await f.prisma.thanhToan.findUniqueOrThrow({
            where: { maYeuCau: first.reference },
          });
          const reopened = await f.agent(user);
          const clock = f.app.get(BookingClock);
          const originalNow = clock.now.bind(clock);
          const originalQuery = f.gateway.query;
          let queryCalls = 0;
          try {
            clock.now = () => new Date(originalNow().getTime() + 120000);
            const before = (await detail(reopened, order)).body;
            assert.equal(before.status, 'PENDING_PAYMENT');
            assert.equal(before.canPay, true);
            assert.equal(before.holdExpiresAt, order.holdExpiresAt);
            f.gateway.query = async () => {
              queryCalls++;
              throw new VnpayQueryError('99');
            };
            const checked = (
              await reopened.post(
                `/bookings/${order.id}/payments/refresh`,
                order.guestAccessToken
                  ? { accessToken: order.guestAccessToken }
                  : {},
              )
            ).body;
            assert.equal(checked.verified, false);
            assert.equal(checked.queryErrorCode, '99');
            assert.equal(checked.booking.status, 'PENDING_PAYMENT');
            const resumed = (await pay(reopened, order)).body;
            assert.equal(
              queryCalls,
              1,
              'resuming must not depend on QueryDr availability',
            );
            assert.equal(resumed.reference, first.reference);
            assert.equal(resumed.paymentUrl, first.paymentUrl);
            assert.equal(resumed.expiresAt, order.holdExpiresAt);
            assert.equal(
              await f.prisma.thanhToan.count({ where: { maDon: order.id } }),
              1,
            );
            const row = await f.prisma.thanhToan.findUniqueOrThrow({
              where: { maYeuCau: first.reference },
            });
            assert.equal(row.ngayTao.getTime(), originalRow.ngayTao.getTime());
            assert.equal(
              row.hanThanhToan.getTime(),
              originalRow.hanThanhToan.getTime(),
            );
            const savedOrder = await f.prisma.donDat.findUniqueOrThrow({
              where: { maDon: order.id },
            });
            assert.equal(
              savedOrder.hanGiuCho.toISOString(),
              order.holdExpiresAt,
            );
            await stranger.post(
              `/bookings/${order.id}/payments`,
              { provider: 'VNPAY', requestKey: randomUUID() },
              404,
            );
            clock.now = () => new Date(order.holdExpiresAt);
            await reopened.post(
              `/bookings/${order.id}/payments`,
              {
                provider: 'VNPAY',
                requestKey: randomUUID(),
                ...(order.guestAccessToken
                  ? { accessToken: order.guestAccessToken }
                  : {}),
              },
              409,
            );
            const expired = (await detail(reopened, order)).body;
            assert.equal(expired.status, 'EXPIRED');
            assert.equal(expired.canPay, false);
            assert.equal(
              await f.prisma.thanhToan.count({ where: { maDon: order.id } }),
              1,
            );
          } finally {
            clock.now = originalNow;
            f.gateway.query = originalQuery;
          }
        },
      );
    }

    await t.test(
      'an old request key still resumes the current pending attempt instead of blocking it',
      async () => {
        const order = await newOrder(guest),
          oldKey = randomUUID();
        const first = (await pay(guest, order, oldKey)).body;
        await ipn(
          fields(first, {
            vnp_ResponseCode: '24',
            vnp_TransactionStatus: '02',
          }),
        );
        const current = (await pay(guest, order)).body;
        const resumed = (await pay(guest, order, oldKey)).body;
        assert.equal(resumed.paymentUrl, current.paymentUrl);
        assert.equal(resumed.reference, current.reference);
        assert.equal(resumed.expiresAt, order.holdExpiresAt);
        assert.equal(
          await f.prisma.thanhToan.count({ where: { maDon: order.id } }),
          2,
        );
        await ipn(fields(current));
        const paid = (await detail(guest, order)).body;
        assert.equal(paid.canPay, false);
        await guest.post(
          `/bookings/${order.id}/payments`,
          {
            provider: 'VNPAY',
            requestKey: randomUUID(),
            accessToken: order.guestAccessToken,
          },
          409,
        );
      },
    );

    await t.test(
      'ownership, CSRF, provider and client amount are enforced',
      async () => {
        const order = await newOrder(customer);
        await stranger.post(
          `/bookings/${order.id}/payments`,
          { provider: 'VNPAY', requestKey: randomUUID() },
          404,
        );
        await other.post(
          `/bookings/${order.id}/payments`,
          { provider: 'VNPAY', requestKey: randomUUID() },
          404,
        );
        await customer.post(
          `/bookings/${order.id}/payments`,
          { provider: 'MOMO', requestKey: randomUUID() },
          400,
        );
        await customer.post(
          `/bookings/${order.id}/payments`,
          { provider: 'VNPAY', requestKey: randomUUID(), amount: 1 },
          400,
        );
        assert.equal(
          (
            await customer.agent
              .post(`/api/bookings/${order.id}/payments`)
              .send({ provider: 'VNPAY', requestKey: randomUUID() })
          ).status,
          403,
        );
        const payment = (await pay(customer, order)).body;
        assert.equal((await ipn(fields(payment))).body.RspCode, '00');
        assert.equal((await detail(customer, order)).body.status, 'CONFIRMED');
        const mine = (await customer.get('/me/bookings')).body.items.find(
          (item) => item.id === order.id,
        );
        assert.equal(mine.payments[0].status, 'SUCCEEDED');
        assert.equal(
          (await stranger.get(`/payments/vnpay/result/${payment.reference}`))
            .status,
          404,
        );
        assert.equal(
          (await customer.get(`/payments/vnpay/result/${payment.reference}`))
            .body.bookingId,
          order.id,
        );
        await stranger.post(
          '/payments/vnpay/recover',
          { returnToken: payment.returnToken },
          404,
        );
      },
    );

    await t.test(
      'signature, merchant, amount, malformed values and duplicate parameters cannot confirm',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        const valid = fields(payment);
        const forged = signed(valid).replace(
          'vnp_Amount=3000000',
          'vnp_Amount=100',
        );
        assert.equal(
          (await guest.get('/payments/vnpay/ipn?' + forged)).body.RspCode,
          '97',
        );
        assert.equal(
          (await ipn({ ...valid, vnp_Amount: '100' })).body.RspCode,
          '04',
        );
        assert.equal(
          (await ipn({ ...valid, vnp_TmnCode: 'BADCODE1' })).body.RspCode,
          '97',
        );
        assert.equal(
          (await ipn({ ...valid, vnp_Amount: '1e5' })).body.RspCode,
          '97',
        );
        assert.equal(
          (
            await guest.get(
              '/payments/vnpay/ipn?' + signed(valid) + '&vnp_Amount=100',
            )
          ).body.RspCode,
          '97',
        );
        const unknown = { ...valid, vnp_TxnRef: 'ASB' + 'a'.repeat(32) };
        assert.equal((await ipn(unknown)).body.RspCode, '01');
        assert.equal(
          (await detail(guest, order)).body.status,
          'PENDING_PAYMENT',
        );
        assert.equal((await ipn(valid)).body.RspCode, '00');
      },
    );

    await t.test(
      'browser return does not confirm; Guest encrypted context recovers in a new session',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        const callback = fields(payment);
        const returned = await stranger.get(
          '/payments/vnpay/return?' + signed(callback),
        );
        assert.equal(returned.status, 303);
        assert.equal(
          new URL(returned.headers.location).searchParams.get('reference'),
          payment.reference,
        );
        assert(!returned.headers.location.includes(order.guestAccessToken));
        assert.equal(
          (await detail(guest, order)).body.status,
          'PENDING_PAYMENT',
        );
        const recovered = (
          await stranger.post('/payments/vnpay/recover', {
            returnToken: payment.returnToken,
          })
        ).body;
        assert.equal(recovered.bookingId, order.id);
        assert.equal(recovered.guestAccessToken, order.guestAccessToken);
        const tampered =
          payment.returnToken.slice(0, -2) +
          (payment.returnToken.endsWith('00') ? '01' : '00');
        await stranger.post(
          '/payments/vnpay/recover',
          { returnToken: tampered },
          404,
        );
        const invalid = await stranger.get(
          '/payments/vnpay/return?vnp_ResponseCode=00',
        );
        assert.equal(
          new URL(invalid.headers.location).searchParams.get('error'),
          'invalid',
        );
        assert.equal((await ipn(callback)).body.RspCode, '00');
      },
    );

    await t.test(
      'definitive failure/cancel permits a fresh attempt without extending the hold',
      async () => {
        const order = await newOrder(guest),
          key = randomUUID(),
          first = (await pay(guest, order, key)).body;
        assert.equal(
          (
            await ipn(
              fields(first, {
                vnp_ResponseCode: '51',
                vnp_TransactionStatus: '02',
              }),
            )
          ).body.RspCode,
          '00',
        );
        let receipt = (await detail(guest, order)).body;
        assert.equal(receipt.status, 'PENDING_PAYMENT');
        assert.equal(receipt.payments[0].status, 'FAILED');
        assert.equal(receipt.canRelease, true);
        await guest.post(
          `/bookings/${order.id}/payments`,
          {
            provider: 'VNPAY',
            requestKey: key,
            accessToken: order.guestAccessToken,
          },
          409,
        );
        const second = (await pay(guest, order)).body;
        assert.notEqual(second.reference, first.reference);
        assert.equal(second.expiresAt, order.holdExpiresAt);
        assert.equal(
          (
            await ipn(
              fields(second, {
                vnp_ResponseCode: '24',
                vnp_TransactionStatus: '02',
              }),
            )
          ).body.RspCode,
          '00',
        );
        receipt = (await detail(guest, order)).body;
        assert.equal(receipt.payments[0].status, 'CANCELLED');
        const third = (await pay(guest, order)).body;
        await ipn(fields(third));
        assert.equal((await detail(guest, order)).body.status, 'CONFIRMED');
      },
    );

    await t.test(
      'uncertain gateway results block another payment and releasing the hold',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        await ipn(
          fields(payment, {
            vnp_ResponseCode: '07',
            vnp_TransactionStatus: '07',
          }),
        );
        const receipt = (await detail(guest, order)).body;
        assert.equal(receipt.payments[0].processingStatus, 'NEEDS_REVIEW');
        assert.equal(receipt.canPay, false);
        assert.equal(receipt.canRelease, false);
        await guest.post(
          `/bookings/${order.id}/payments`,
          {
            provider: 'VNPAY',
            requestKey: randomUUID(),
            accessToken: order.guestAccessToken,
          },
          409,
        );
        await guest.post(
          `/bookings/${order.id}/release`,
          { accessToken: order.guestAccessToken },
          409,
        );
      },
    );

    await t.test(
      'late success records money result without reviving expired order or taking a replacement slot',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        const before = new Date(Math.floor(Date.now() / 1000) * 1000 - 2000);
        await f.prisma.donDat.update({
          where: { maDon: order.id },
          data: { hanGiuCho: before },
        });
        await f.prisma.thanhToan.updateMany({
          where: { maDon: order.id },
          data: { hanThanhToan: before },
        });
        assert.equal((await detail(guest, order)).body.status, 'EXPIRED');
        const block = order.blocks[0];
        const from = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Ho_Chi_Minh',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(block.startsAt));
        const replacement = await newOrder(stranger, [
          { courtId: block.courtId, date: f.date, from },
        ]);
        const nextPayment = (await pay(stranger, replacement)).body;
        await ipn(fields(nextPayment));
        assert.equal((await ipn(fields(payment))).body.RspCode, '00');
        const receipt = (await detail(guest, order)).body;
        assert.equal(receipt.status, 'EXPIRED');
        assert.equal(receipt.payments[0].status, 'SUCCEEDED');
        assert.equal(receipt.payments[0].processingStatus, 'NEEDS_REVIEW');
        assert.equal(
          (await detail(stranger, replacement)).body.status,
          'CONFIRMED',
        );
      },
    );

    await t.test(
      'late success for a superseded failed attempt cannot apply a second successful payment',
      async () => {
        const order = await newOrder(customer),
          first = (await pay(customer, order)).body;
        await ipn(
          fields(first, {
            vnp_ResponseCode: '13',
            vnp_TransactionStatus: '02',
            vnp_TransactionNo: '0',
          }),
        );
        const second = (await pay(customer, order)).body;
        await ipn(fields(second));
        await ipn(fields(first));
        const receipt = (await detail(customer, order)).body;
        assert.equal(receipt.status, 'CONFIRMED');
        assert.equal(
          receipt.payments.filter((p) => p.processingStatus === 'APPLIED')
            .length,
          1,
        );
        assert.equal(
          receipt.payments.filter((p) => p.processingStatus === 'NEEDS_REVIEW')
            .length,
          1,
        );
      },
    );

    await t.test(
      'verified server query confirms when IPN/browser never arrives; a query failure changes nothing',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        const original = f.gateway.query;
        try {
          f.gateway.query = async () => {
            throw new Error('Simulated gateway outage');
          };
          await guest.post(`/bookings/${order.id}/payments/refresh`, {
            accessToken: order.guestAccessToken,
          });
          assert.equal(
            (await detail(guest, order)).body.status,
            'PENDING_PAYMENT',
          );
          const otherOrder = await newOrder(customer),
            otherPayment = (await pay(customer, otherOrder)).body;
          f.gateway.query = async () => ({
            ...fields(otherPayment),
            vnp_TransactionType: '01',
          });
          const refreshed = (
            await customer.post(`/bookings/${otherOrder.id}/payments/refresh`)
          ).body;
          assert.equal(refreshed.verified, true);
          assert.equal(refreshed.booking.status, 'CONFIRMED');
          assert.equal(
            (await detail(guest, order)).body.payments[0].status,
            'PENDING',
          );
          assert(payment.reference !== otherPayment.reference);
        } finally {
          f.gateway.query = original;
        }
      },
    );

    await t.test(
      'a gateway transaction cannot be reused for another order',
      async () => {
        const firstOrder = await newOrder(guest),
          first = (await pay(guest, firstOrder)).body;
        const data = fields(first);
        await ipn(data);
        const secondOrder = await newOrder(guest),
          second = (await pay(guest, secondOrder)).body;
        assert.equal(
          (
            await ipn(
              fields(second, { vnp_TransactionNo: data.vnp_TransactionNo }),
            )
          ).body.RspCode,
          '99',
        );
        assert.equal(
          (await detail(guest, secondOrder)).body.status,
          'PENDING_PAYMENT',
        );
      },
    );

    await t.test(
      'payment creation races release safely; an expired/released order cannot start payment',
      async () => {
        const order = await newOrder(guest);
        const results = await Promise.all([
          guest.post(
            `/bookings/${order.id}/payments`,
            {
              provider: 'VNPAY',
              requestKey: randomUUID(),
              accessToken: order.guestAccessToken,
            },
            null,
          ),
          guest.post(
            `/bookings/${order.id}/release`,
            { accessToken: order.guestAccessToken },
            null,
          ),
        ]);
        assert.equal(results.filter((r) => r.status === 200).length, 1);
        assert.equal(results.filter((r) => r.status === 409).length, 1);
        const released = await newOrder(guest);
        await guest.post(`/bookings/${released.id}/release`, {
          accessToken: released.guestAccessToken,
        });
        await guest.post(
          `/bookings/${released.id}/payments`,
          {
            provider: 'VNPAY',
            requestKey: randomUUID(),
            accessToken: released.guestAccessToken,
          },
          409,
        );
      },
    );
    await t.test(
      'expired orders cannot start payment even if the expiry job has not run',
      async () => {
        const order = await newOrder(guest);
        await f.prisma.donDat.update({
          where: { maDon: order.id },
          data: { hanGiuCho: new Date(Date.now() - 86400000) },
        });
        await guest.post(
          `/bookings/${order.id}/payments`,
          {
            provider: 'VNPAY',
            requestKey: randomUUID(),
            accessToken: order.guestAccessToken,
          },
          409,
        );
        assert.equal(
          await f.prisma.thanhToan.count({ where: { maDon: order.id } }),
          0,
        );
        assert.equal((await detail(guest, order)).body.status, 'EXPIRED');
      },
    );
    await t.test(
      'disabling new payments leaves valid signed IPN processing available',
      async () => {
        const order = await newOrder(guest),
          payment = (await pay(guest, order)).body;
        settings.enabled = false;
        try {
          await guest.post(
            `/bookings/${order.id}/payments`,
            {
              provider: 'VNPAY',
              requestKey: randomUUID(),
              accessToken: order.guestAccessToken,
            },
            503,
          );
          assert.equal((await detail(guest, order)).body.paymentEnabled, false);
          assert.equal((await ipn(fields(payment))).body.RspCode, '00');
          assert.equal((await detail(guest, order)).body.status, 'CONFIRMED');
        } finally {
          settings.enabled = true;
        }
      },
    );
  } finally {
    await f.cleanup();
  }
});
