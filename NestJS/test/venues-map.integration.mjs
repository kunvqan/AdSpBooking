import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookingFixture } from './booking-fixture.mjs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { ConfigService } from '@nestjs/config';
import { setTimeout as delay } from 'node:timers/promises';

test('venue geocoding requires login, caches results and enforces one upstream request across users', async () => {
  const f = await bookingFixture();
  const originalFetch = globalThis.fetch;
  const calls = [];
  let release;
  let started;
  const pending = new Promise(resolve => { started = resolve; });
  try {
    const config = f.app.get(ConfigService);
    config.set('GEOCODING_ENABLED', 'true');
    config.set('GEOCODING_BASE_URL', 'https://geocoding.example');
    globalThis.fetch = async (input, options) => {
      const url = new URL(input);
      assert.equal(url.origin, 'https://geocoding.example');
      assert.match(options.headers['User-Agent'], /AdSpBooking/);
      calls.push({ url, at: Date.now() });
      if (url.searchParams.get('q') === 'provider failure') return new Response('', { status: 503 });
      const point = { display_name: 'Địa chỉ kết quả tại Việt Nam', lon: '106.7123456', lat: '10.8012345' };
      if (url.searchParams.get('q') === 'slow provider') {
        started();
        return new Promise(resolve => { release = () => resolve(Response.json([point])); });
      }
      return Response.json(url.pathname === '/search' ? [point, { lon: 'bad', lat: 0 }] : point);
    };
    const guest = await f.agent(), first = await f.agent(f.users[0]), second = await f.agent(f.users[1]);
    const search = '/venue-locations/search?q=' + encodeURIComponent('Thủ Đức, Hồ Chí Minh');
    assert.equal((await guest.get(search)).status, 401);
    for (const path of ['/venue-locations/search?q=ab', '/venue-locations/search?q=a&q=b', '/venue-locations/reverse?longitude=106.7', '/venue-locations/reverse?longitude=181&latitude=10', '/venue-locations/reverse?longitude=&latitude=10']) assert.equal((await first.get(path)).status, 400);
    assert.equal(calls.length, 0);
    const result = await first.get(search);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.items, [{ address: 'Địa chỉ kết quả tại Việt Nam', longitude: 106.7123456, latitude: 10.8012345 }]);
    assert.equal(calls[0].url.searchParams.get('countrycodes'), 'vn');
    assert.equal((await second.get(search)).status, 200);
    assert.equal(calls.length, 1);
    assert.equal((await second.get('/venue-locations/search?q=another%20address')).status, 429);
    assert.equal(calls.length, 1);
    await delay(1150);
    const reverse = await second.get('/venue-locations/reverse?longitude=106.7123456&latitude=10.8012345');
    assert.equal(reverse.status, 200);
    assert.equal(reverse.body.item.address, 'Địa chỉ kết quả tại Việt Nam');
    assert(calls[1].at - calls[0].at >= 1100);
    await delay(1150);
    assert.equal((await first.get('/venue-locations/search?q=provider%20failure')).status, 503);
    config.set('GEOCODING_ENABLED', 'false');
    assert.equal((await first.get(search)).status, 503);
    assert.equal(calls.length, 3);
    config.set('GEOCODING_ENABLED', 'true');
    await delay(1150);
    const slow = first.get('/venue-locations/search?q=slow%20provider').then(response => response);
    await pending;
    await delay(1150);
    assert.equal((await second.get('/venue-locations/search?q=another%20user')).status, 429);
    assert.equal(calls.length, 4);
    release();
    assert.equal((await slow).status, 200);
    await f.prisma.taiKhoan.update({ where: { maTaiKhoan: f.ids[1] }, data: { vaiTro: 'STAFF' } });
    assert.equal((await second.get(search)).status, 403);
  } finally {
    release?.();
    globalThis.fetch = originalFetch;
    await f.cleanup();
  }
});

test('Google Maps links use the exact address even when legacy coordinates exist', async () => {
  const vite = await createServer({
    root: fileURLToPath(new URL('../../ReactJS', import.meta.url)),
    cacheDir: fileURLToPath(new URL('../../node_modules/.cache/vite-tests/maps', import.meta.url)),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { googleMapsUrl } = await vite.ssrLoadModule('/src/features/maps/google-maps.ts');
    for (const address of ['25/7 Nguyễn Văn Đậu, TP. Hồ Chí Minh', 'Hẻm #2 & sân A+B? 100% / Việt Nam']) {
      const link = new URL(googleMapsUrl({ address, name: 'Do not search this name', kinhDo: 106.71, viDo: 10.801 }));
      assert.equal(link.origin + link.pathname, 'https://www.google.com/maps/search/');
      assert.equal(link.searchParams.get('api'), '1');
      assert.equal(link.searchParams.get('query'), address);
      assert.equal([...link.searchParams].length, 2);
      assert.equal(link.hash, '');
    }
  } finally {
    await vite.close();
  }
});

test('venue map uses real coordinates, bounded public results and production HTTP routing', async (t) => {
  const f = await bookingFixture();
  const extra = [];
  try {
    const guest = await f.agent(),
      customer = await f.agent(f.users[0]);
    await f.prisma.cumSan.update({
      where: { maCumSan: f.venue.maCumSan },
      data: { kinhDo: 106.71, viDo: 10.801 },
    });
    const zero = await f.prisma.cumSan.create({
      data: {
        tenCumSan: f.tag + '-zero',
        diaChi: 'Zero coordinate fixture',
        kinhDo: 0,
        viDo: 0,
      },
    });
    extra.push(zero.maCumSan);
    const missing = await f.prisma.cumSan.create({
      data: { tenCumSan: f.tag + '-missing', diaChi: 'No coordinate fixture' },
    });
    extra.push(missing.maCumSan);
    const url = '/venues/map?' + new URLSearchParams({ q: f.tag });

    await t.test(
      'Guest and customer receive the same safe data; zero coordinates are valid and missing pairs are excluded',
      async () => {
        const first = await guest.get(url),
          second = await customer.get(url);
        assert.equal(first.status, 200);
        assert.deepEqual(first.body, second.body);
        assert.equal(first.body.total, 2);
        const venue = first.body.items.find((v) => v.id === f.venue.maCumSan);
        assert.equal(venue.kinhDo, 106.71);
        assert.equal(venue.viDo, 10.801);
        assert.equal(venue.courtCount, 3);
        assert.equal(venue.activeCourtCount, 2);
        assert.equal(venue.opensAt, '06:00');
        assert.equal(venue.closesAt, '23:00');
        assert.equal(venue.timeZone, 'Asia/Ho_Chi_Minh');
        assert(
          first.body.items.some(
            (v) => v.id === zero.maCumSan && v.kinhDo === 0 && v.viDo === 0,
          ),
        );
        assert(!first.body.items.some((v) => v.id === missing.maCumSan));
        assert(!JSON.stringify(first.body).includes('phanCong'));
        assert.equal(
          (await guest.get('/venues/' + f.venue.maCumSan)).status,
          200,
        );
      },
    );

    await t.test(
      'bounds include their edges and query filters also search addresses',
      async () => {
        const edge = await guest.get(url + '&bbox=106.71,10.801,107,11');
        assert.equal(edge.status, 200);
        assert.deepEqual(
          edge.body.items.map((v) => v.id),
          [f.venue.maCumSan],
        );
        const empty = await guest.get(url + '&bbox=100,1,101,2');
        assert.equal(empty.body.total, 0);
        assert.deepEqual(empty.body.items, []);
        const address = await guest.get(
          '/venues/map?' +
            new URLSearchParams({
              q: 'Zero coordinate fixture',
              bbox: '-1,-1,1,1',
            }),
        );
        assert.equal(address.status, 200);
        assert(address.body.items.some((v) => v.id === zero.maCumSan));
      },
    );

    await t.test(
      'malformed, repeated and out-of-range filters return 400',
      async () => {
        for (const bbox of [
          '',
          '1,2,3',
          '1,,3,4',
          'NaN,0,1,2',
          '0,0,Infinity,2',
          '-181,0,1,2',
          '1,-91,2,3',
          '3,1,2,4',
          '1,4,3,2',
          '0,0,0,1',
          '0x10,0,20,1',
        ])
          assert.equal(
            (await guest.get('/venues/map?' + new URLSearchParams({ bbox })))
              .status,
            400,
            bbox,
          );
        assert.equal(
          (await guest.get('/venues/map?bbox=0,0,1,1&bbox=1,1,2,2')).status,
          400,
        );
        assert.equal((await guest.get('/venues/map?q=a&q=b')).status, 400);
        assert.equal(
          (await guest.get('/venues/map?q=' + 'x'.repeat(101))).status,
          400,
        );
      },
    );

    await t.test(
      'map results are independent of the six-item list page and explicitly report truncation',
      async () => {
        const prefix = f.tag + '-limit-';
        await f.prisma.cumSan.createMany({
          data: Array.from({ length: 201 }, (_, i) => ({
            tenCumSan: prefix + i,
            diaChi: 'Map result limit fixture',
            kinhDo: 106.75,
            viDo: 10.82,
          })),
        });
        extra.push(
          ...(
            await f.prisma.cumSan.findMany({
              where: { tenCumSan: { startsWith: prefix } },
              select: { maCumSan: true },
            })
          ).map((v) => v.maCumSan),
        );
        const result = await guest.get(
          '/venues/map?' + new URLSearchParams({ q: prefix }),
        );
        assert.equal(result.status, 200);
        assert.equal(result.body.total, 201);
        assert.equal(result.body.items.length, 200);
        assert.equal(result.body.limit, 200);
        assert.equal(result.body.truncated, true);
        const list = await guest.get(
          '/venues?' +
            new URLSearchParams({ q: prefix, page: '1', pageSize: '6' }),
        );
        assert.equal(list.body.items.length, 6);
      },
    );
  } finally {
    if (extra.length)
      await f.prisma.cumSan.deleteMany({ where: { maCumSan: { in: extra } } });
    await f.cleanup();
  }
});
