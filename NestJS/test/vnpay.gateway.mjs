import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  VnpayGateway,
  vnpayDate,
  parseVnpayDate,
  vnpayQuery,
} from '../dist/payments/vnpay.gateway.js';

const config = {
  enabled: true,
  tmnCode: 'TESTCODE',
  hashSecret: 'protocol-test-only-secret',
  paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  queryUrl: 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction',
  returnUrl: 'https://test.example/api/payments/vnpay/return',
  version: '2.1.0',
  currency: 'VND',
  locale: 'vn',
};
const responseKeys = [
  'vnp_ResponseId',
  'vnp_Command',
  'vnp_ResponseCode',
  'vnp_Message',
  'vnp_TmnCode',
  'vnp_TxnRef',
  'vnp_Amount',
  'vnp_BankCode',
  'vnp_PayDate',
  'vnp_TransactionNo',
  'vnp_TransactionType',
  'vnp_TransactionStatus',
  'vnp_OrderInfo',
  'vnp_PromotionCode',
  'vnp_PromotionAmount',
];

test('VNPay wire encoding and Vietnamese timestamps', () => {
  assert.equal(
    vnpayQuery({ vnp_Z: 'A+B &C', vnp_A: 'Sân 1', vnp_SecureHash: 'ignored' }),
    'vnp_A=S%C3%A2n+1&vnp_Z=A%2BB+%26C',
  );
  assert.equal(
    vnpayQuery({ vnp_a: '3', vnp_Z: '2', vnp_A: '1' }),
    'vnp_A=1&vnp_Z=2&vnp_a=3',
  );
  assert.equal(vnpayDate(new Date('2026-11-05T17:30:00Z')), '20261106003000');
  assert.equal(
    parseVnpayDate('20261106003000').toISOString(),
    '2026-11-05T17:30:00.000Z',
  );
  assert.equal(parseVnpayDate('20260230003000'), null);
  assert.equal(parseVnpayDate('20261106243000'), null);
  const gateway = new VnpayGateway(config);
  const createdAt = new Date('2026-11-05T10:00:00Z');
  const expiresAt = new Date('2026-11-05T10:03:00Z');
  const url = new URL(
    gateway.paymentUrl({
      reference: 'ASB' + '1'.repeat(32),
      bookingId: 42,
      amount: '1234500',
      createdAt,
      expiresAt,
      ip: '::ffff:127.0.0.1',
    }),
  );
  assert.equal(url.searchParams.get('vnp_CreateDate'), '20261105170000');
  assert.equal(url.searchParams.get('vnp_ExpireDate'), '20261105170300');
  assert.equal(url.searchParams.get('vnp_IpAddr'), '127.0.0.1');
  const signature = url.searchParams.get('vnp_SecureHash');
  url.searchParams.delete('vnp_SecureHash');
  assert.equal(
    signature,
    createHmac('sha512', config.hashSecret)
      .update(url.searchParams.toString())
      .digest('hex'),
  );
});

test('QueryDr requests and responses have separate documented checksum formats', async () => {
  const gateway = new VnpayGateway(config);
  const original = globalThis.fetch;
  const reference = 'ASB' + '2'.repeat(32);
  const result = {
    vnp_ResponseId: 'response1',
    vnp_Command: 'querydr',
    vnp_ResponseCode: '00',
    vnp_Message: 'Success',
    vnp_TmnCode: config.tmnCode,
    vnp_TxnRef: reference,
    vnp_Amount: '1234500',
    vnp_BankCode: 'NCB',
    vnp_PayDate: '20261105170100',
    vnp_TransactionNo: '12345678',
    vnp_TransactionType: '01',
    vnp_TransactionStatus: '00',
    vnp_OrderInfo: 'Thanh toan don dat san 42',
  };
  const sign = (data) =>
    createHmac('sha512', config.hashSecret)
      .update(responseKeys.map((key) => data[key] ?? '').join('|'))
      .digest('hex');
  let tampered = false;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, config.queryUrl);
      assert.equal(options.method, 'POST');
      const body = JSON.parse(options.body);
      const requestString = [
        body.vnp_RequestId,
        '2.1.0',
        'querydr',
        'TESTCODE',
        reference,
        '20261105170000',
        '20261105170200',
        '127.0.0.1',
        `Truy van giao dich ${reference}`,
      ].join('|');
      assert.equal(
        body.vnp_SecureHash,
        createHmac('sha512', config.hashSecret)
          .update(requestString)
          .digest('hex'),
      );
      const signed = { ...result, vnp_SecureHash: sign(result) };
      if (tampered) signed.vnp_Amount = '1';
      return new Response(JSON.stringify(signed), { status: 200 });
    };
    const input = {
      reference,
      createdAt: new Date('2026-11-05T10:00:00Z'),
      now: new Date('2026-11-05T10:02:00Z'),
      ip: '127.0.0.1',
    };
    assert.equal((await gateway.query(input)).vnp_TransactionStatus, '00');
    tampered = true;
    assert.equal(await gateway.query(input), null);
  } finally {
    globalThis.fetch = original;
  }
});

test('QueryDr reports provider code 99 explicitly without treating it as a payment result', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ vnp_ResponseCode: '99', vnp_Message: 'Unexpected error' }));
    await assert.rejects(() => new VnpayGateway(config).query({
      reference: 'ASB' + '3'.repeat(32), createdAt: new Date(), now: new Date(), ip: '127.0.0.1',
    }), (error) => error instanceof Error && error.name === 'VnpayQueryError' && error.providerCode === '99' && !error.message.includes(config.hashSecret));
  } finally { globalThis.fetch = original; }
});

test('QueryDr validates numeric JSON fields and optional nulls before normalizing status codes', async () => {
  const original = globalThis.fetch;
  const reference = 'ASB' + '4'.repeat(32);
  const data = {
    vnp_ResponseId: 'numeric-response', vnp_Command: 'querydr', vnp_ResponseCode: '00',
    vnp_Message: 'Success', vnp_TmnCode: config.tmnCode, vnp_TxnRef: reference,
    vnp_Amount: 1234500, vnp_BankCode: 'NCB', vnp_PayDate: 20261105170100,
    vnp_TransactionNo: 12345678, vnp_TransactionType: 1, vnp_TransactionStatus: 0,
    vnp_OrderInfo: 'Thanh toan don dat san 42', vnp_PromotionCode: null, vnp_PromotionAmount: 0,
  };
  const signature = createHmac('sha512', config.hashSecret).update(responseKeys.map((key) => data[key] ?? '').join('|')).digest('hex');
  let tampered = false;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ ...data, vnp_Amount: tampered ? 1 : data.vnp_Amount, vnp_SecureHash: signature }));
    const input = { reference, createdAt: new Date(), now: new Date(), ip: '127.0.0.1' };
    const result = await new VnpayGateway(config).query(input);
    assert.ok(result !== null);
    assert.equal(result.vnp_Amount, '1234500');
    assert.equal(result.vnp_TransactionStatus, '00');
    assert.equal(result.vnp_TransactionType, '01');
    assert.equal(result.vnp_TransactionNo, '12345678');
    tampered = true;
    assert.equal(await new VnpayGateway(config).query(input), null);
  } finally { globalThis.fetch = original; }
});
