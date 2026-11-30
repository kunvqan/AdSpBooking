import 'reflect-metadata';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RedisStore } from 'connect-redis';
import * as argon2 from 'argon2';
import request from 'supertest';
import assert from 'node:assert/strict';

export async function bookingFixture({ origins = [], paymentConfig } = {}) {
  config({
    path: fileURLToPath(new URL('../../.env', import.meta.url)),
    quiet: true,
  });
  const [
    { AppModule },
    { PrismaService },
    { RedisService },
    { MailService },
    { BookingsService },
    { configureHttpApp },
    { vnpayConfig },
    { VnpayGateway },
    { PaymentsService },
  ] = await Promise.all([
    import('../dist/app.module.js'),
    import('../dist/prisma/prisma.service.js'),
    import('../dist/redis/redis.service.js'),
    import('../dist/mail/mail.service.js'),
    import('../dist/bookings/services/bookings.service.js'),
    import('../dist/http-app.js'),
    import('../dist/config/vnpay.config.js'),
    import('../dist/payments/vnpay.gateway.js'),
    import('../dist/payments/payments.service.js'),
  ]);
  const tag = `bookingtest${Date.now()}${randomBytes(3).toString('hex')}`,
    prefix = `adspbooking:qa:${tag}:`;
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(vnpayConfig.KEY)
    .useValue(
      paymentConfig ?? {
        enabled: false,
        tmnCode: 'TESTCODE',
        hashSecret: 'integration-test-only-secret',
        paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
        queryUrl:
          'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction',
        returnUrl: 'https://test.example/api/payments/vnpay/return',
        ipnUrl: 'https://test.example/api/payments/vnpay/ipn',
        resultUrl: 'http://localhost:5173/payments/result',
        version: '2.1.0',
        currency: 'VND',
        locale: 'vn',
        timeZone: 'Asia/Ho_Chi_Minh',
      },
    )
    .overrideProvider(MailService)
    .useValue({
      sendOtp: async () => {
        throw new Error('Booking tests must not send mail');
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false }),
    prisma = app.get(PrismaService),
    redis = app.get(RedisService),
    service = app.get(BookingsService);
  const client = redis.client;
  const gateway = app.get(VnpayGateway);
  // All integration fixtures prohibit outgoing gateway queries by default.
  gateway.query = async () => null;
  const read = redis.read.bind(redis),
    write = redis.write.bind(redis),
    script = redis.script.bind(redis);
  redis.read = (key) => read(prefix + key);
  redis.write = (key, value, seconds) => write(prefix + key, value, seconds);
  redis.script = (source, keys, args) =>
    script(
      source,
      keys.map((key) => prefix + key),
      args,
    );
  redis.createSessionStore = (ttl) =>
    new RedisStore({
      client,
      prefix: prefix + 'session:',
      ttl,
      disableTouch: true,
    });
  const configService = app.get(ConfigService);
  configService.set(
    'FRONTEND_ORIGINS',
    [configService.getOrThrow('FRONTEND_ORIGINS'), ...origins].join(','),
  );
  configureHttpApp(app);
  await app.init();
  let venue;
  const ids = [];
  const fixture = {
    tag,
    prefix,
    app,
    prisma,
    redis,
    client,
    service,
    ids,
    gateway,
    payments: app.get(PaymentsService),
  };
  fixture.cleanup = async () => {
    try {
      if (venue) {
        await prisma.tinNhan.deleteMany({ where: { hoiThoai: { maCumSan: venue.maCumSan } } });
        await prisma.hoiThoai.deleteMany({ where: { maCumSan: venue.maCumSan } });
        await prisma.taiKhoanCumSan.deleteMany({ where: { maCumSan: venue.maCumSan } });
        const courts = await prisma.san.findMany({
          where: { maCumSan: venue.maCumSan },
          select: { maSan: true },
        });
        const courtIds = courts.map((c) => c.maSan);
        const rows = await prisma.chiTietDatSan.findMany({
          where: { maSan: { in: courtIds } },
          select: { maDon: true },
        });
        const bookingIds = [...new Set(rows.map((row) => row.maDon))];
        // Only records belonging to the newly created fixture courts are removed.
        await prisma.tinNhan.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.yeuCauHuy.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.thanhToan.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.lichDatCoDinh.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.lichSuDoiDatSan.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.chiTietDatSan.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.donDat.deleteMany({
          where: { maDon: { in: bookingIds } },
        });
        await prisma.bangGia.deleteMany({ where: { maSan: { in: courtIds } } });
        await prisma.san.deleteMany({ where: { maCumSan: venue.maCumSan } });
        await prisma.cumSan.delete({ where: { maCumSan: venue.maCumSan } });
      }
      await prisma.taiKhoan.deleteMany({ where: { maTaiKhoan: { in: ids } } });
      for await (const keys of client.scanIterator({
        MATCH: prefix + '*',
        COUNT: 100,
      }))
        if (keys.length) await client.del(keys);
    } finally {
      await app.close();
    }
  };
  try {
    const future = new Date(Date.now() + 2 * 86400000);
    fixture.date = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(future);
    fixture.password = randomBytes(18).toString('hex');
    const hash = await argon2.hash(fixture.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    venue = await prisma.cumSan.create({
      data: { tenCumSan: tag, diaChi: 'Địa điểm kiểm thử tạm thời' },
    });
    fixture.venue = venue;
    fixture.courts = await Promise.all(
      ['ACTIVE', 'ACTIVE', 'MAINTENANCE'].map((status, index) =>
        prisma.san.create({
          data: {
            maCumSan: venue.maCumSan,
            tenSan: `Sân kiểm thử ${index + 1}`,
            trangThai: status,
          },
        }),
      ),
    );
    const time = (hour) => new Date(Date.UTC(1970, 0, 1, hour));
    for (const court of fixture.courts) {
      for (let day = 0; day < 7; day++) {
        await prisma.bangGia.createMany({
          data: [
            {
              maSan: court.maSan,
              thuTrongTuan: day,
              gioBatDau: time(6),
              gioKetThuc: time(16),
              donGiaGio: 60000,
            },
            {
              maSan: court.maSan,
              thuTrongTuan: day,
              gioBatDau: time(16),
              gioKetThuc: time(23),
              donGiaGio: 100000,
            },
          ],
        });
      }
    }
    fixture.specialPrice = await prisma.bangGia.create({
      data: {
        maSan: fixture.courts[0].maSan,
        ngayCuThe: new Date(fixture.date + 'T00:00:00Z'),
        gioBatDau: time(18),
        gioKetThuc: time(20),
        donGiaGio: 120000,
      },
    });
    fixture.users = [];
    for (const suffix of ['customer', 'other']) {
      const user = await prisma.taiKhoan.create({
        data: {
          hoTen: `Khách kiểm thử ${suffix}`,
          email: `${tag}-${suffix}@example.invalid`,
          matKhauHash: hash,
          ngayXacThucEmail: new Date(),
        },
      });
      ids.push(user.maTaiKhoan);
      fixture.users.push(user);
    }
    fixture.browserContact = {
      name: 'Khách kiểm thử giao diện',
      phone: '0901234567',
      email: `${tag}-browser@example.invalid`,
    };
    fixture.contact = {
      contactName: 'Khách đặt thử',
      contactPhone: '0901234567',
      contactEmail: `${tag}-guest@example.invalid`,
    };
    fixture.agent = async (user) => {
      const agent = request.agent(app.getHttpServer());
      let sessionInfo = (await agent.get('/api/auth/session')).body;
      const send = async (method, url, body, expected) => {
        const response = await agent[method]('/api' + url)
          .set('Origin', 'http://localhost:5173')
          .set('X-CSRF-Token', sessionInfo.csrfToken)
          .send(body);
        if (expected !== null)
          assert.equal(
            response.status,
            expected,
            `${url}: unexpected HTTP ${response.status}`,
          );
        if (response.body.csrfToken) sessionInfo = response.body;
        return response;
      };
      const api = {
        agent,
        get: (url) => agent.get('/api' + url),
        refresh: async () => {
          const response = await agent.get('/api/auth/session');
          sessionInfo = response.body;
          return response;
        },
        post: (url, body = {}, expected = 200) =>
          send('post', url, body, expected),
        patch: (url, body, expected = 200) =>
          send('patch', url, body, expected),
        delete: (url, expected = 200) => send('delete', url, {}, expected),
      };
      if (user)
        await api.post('/auth/login', {
          method: 'email',
          identifier: user.email,
          password: fixture.password,
        });
      return api;
    };
    return fixture;
  } catch (error) {
    await fixture.cleanup();
    throw error;
  }
}
