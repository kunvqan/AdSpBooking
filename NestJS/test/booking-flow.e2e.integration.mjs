import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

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

function signed(fields) {
  const query = new URLSearchParams(Object.keys(fields).sort().map((key) => [key, fields[key]])).toString();
  const signature = createHmac('sha512', settings.hashSecret).update(query).digest('hex');
  return `${query}&vnp_SecureHash=${signature}`;
}

test('E2E: Guest quotes, creates, pays and sees a confirmed booking', async () => {
  const f = await bookingFixture({ paymentConfig: settings });
  try {
    const guest = await f.agent();
    const selection = {
      courtId: f.courts[0].maSan,
      date: f.date,
      from: '13:00',
      to: '14:00',
    };
    const quoteResponse = await guest.post('/bookings/quote', selection);
    assert.equal(quoteResponse.status, 200);
    const quote = quoteResponse.body;
    assert.equal(quote.blocks.length, 2);

    const createResponse = await guest.post('/bookings', {
      ...selection,
      contactName: f.contact.contactName,
      contactPhone: f.contact.contactPhone,
      quoteHash: quote.quoteHash,
      requestKey: randomUUID(),
    }, 201);
    const order = createResponse.body;
    assert.equal(order.status, 'PENDING_PAYMENT');
    assert.equal(order.blocks.length, 2);

    const paymentResponse = await guest.post(`/bookings/${order.id}/payments`, {
      provider: 'VNPAY',
      requestKey: randomUUID(),
      accessToken: order.guestAccessToken,
    });
    assert.equal(paymentResponse.status, 200);
    const payment = paymentResponse.body;
    assert.equal(new URL(payment.paymentUrl).searchParams.get('vnp_Amount'), String(Number(order.total) * 100));

    const callback = {
      vnp_TmnCode: settings.tmnCode,
      vnp_TxnRef: payment.reference,
      vnp_Amount: new URL(payment.paymentUrl).searchParams.get('vnp_Amount'),
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
      vnp_TransactionNo: '100000001',
      vnp_PayDate: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace(/[-:T]/g, ''),
    };
    const ipnResponse = await guest.get(`/payments/vnpay/ipn?${signed(callback)}`);
    assert.equal(ipnResponse.body.RspCode, '00');

    const receipt = await guest.get(`/bookings/${order.id}`).set('X-Booking-Token', order.guestAccessToken);
    assert.equal(receipt.status, 200);
    assert.equal(receipt.body.status, 'CONFIRMED');
    assert.equal(receipt.body.payments[0].processingStatus, 'APPLIED');
    assert.equal(receipt.body.blocks.length, 2);
    const availability = await guest.get(`/courts/${f.courts[0].maSan}/availability?date=${f.date}`);
    assert(availability.body.slots.filter((item) => ['13:00', '13:30'].includes(item.from)).every((item) => item.state === 'BOOKED'));
  } finally {
    await f.cleanup();
  }
});
