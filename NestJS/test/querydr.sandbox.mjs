// Opt-in, read-only check against a real Sandbox transaction; never run by the unit suite.
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../dist/prisma/prisma.service.js';
import { VnpayGateway } from '../dist/payments/vnpay.gateway.js';
import { vnpayConfig } from '../dist/config/vnpay.config.js';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
const { values } = parseArgs({ options: { booking: { type: 'string' } } });
assert.ok(/^[1-9]\d*$/.test(values.booking ?? ''), 'Supply --booking=<existing Sandbox booking ID>.');
const prisma = new PrismaService(new ConfigService(process.env));
const realFetch = globalThis.fetch;
try {
  const payment = await prisma.thanhToan.findFirstOrThrow({
    where: { maDon: Number(values.booking), congThanhToan: 'VNPAY', trangThai: 'SUCCEEDED' },
    orderBy: { maThanhToan: 'desc' },
  });
  globalThis.fetch = async (...args) => {
    const request = JSON.parse(args[1].body);
    const response = await realFetch(...args);
    const body = await response.clone().json().catch(() => null);
    console.log(JSON.stringify({
      booking: Number(values.booking),
      requestId: request.vnp_RequestId,
      requestDate: request.vnp_CreateDate,
      transactionDate: request.vnp_TransactionDate,
      httpStatus: response.status,
      responseCode: body?.vnp_ResponseCode ?? null,
      transactionStatus: body?.vnp_TransactionStatus ?? null,
      hasSignature: Boolean(body?.vnp_SecureHash),
    }));
    return response;
  };
  const result = await new VnpayGateway(vnpayConfig()).query({
    reference: payment.maYeuCau,
    createdAt: payment.ngayTao,
    now: new Date(),
    ip: '127.0.0.1',
  });
  assert.ok(result !== null, 'QueryDr response did not pass signature and transaction validation.');
  assert.equal(result.vnp_TransactionStatus, '00', 'Known successful transaction must remain successful.');
  assert.ok(payment.soTien.mul(100).equals(result.vnp_Amount), 'QueryDr amount must match the persisted payment.');
  console.log('PASS: verified QueryDr result matches the successful payment; database was not changed.');
} finally {
  globalThis.fetch = realFetch;
  await prisma.$disconnect();
}
