import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import { bookingFixture } from './booking-fixture.mjs';

test('public availability events reach both tabs and refresh hold/release/expiry state', { timeout: 30000 }, async () => {
  const f = await bookingFixture();
  const sockets = [];
  try {
    await f.app.listen(0, '127.0.0.1');
    const { io } = await import('socket.io-client');
    const url = await f.app.getUrl();
    const connect = async (venueId = f.venue.maCumSan, origin = 'http://localhost:5173') => {
      const socket = io(url + '/availability', { path: '/api/booking-chat/socket.io', transports: ['websocket'], auth: { venueId }, extraHeaders: { Origin: origin }, autoConnect: false, reconnection: false, timeout: 2000 });
      sockets.push(socket);
      await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect(); });
      return socket;
    };
    const first = await connect(), second = await connect();
    await assert.rejects(() => connect(f.venue.maCumSan, 'https://untrusted.example'));
    await assert.rejects(() => connect(-1));
    const next = socket => once(socket, 'availability:changed', { signal: AbortSignal.timeout(3000) }).then(([event]) => event);
    const guest = await f.agent();
    const create = async from => {
      const selection = { slots: [{ courtId: f.courts[0].maSan, date: f.date, from }] };
      const quote = (await guest.post('/bookings/quote', selection)).body;
      return (await guest.post('/bookings', { ...selection, ...f.contact, quoteHash: quote.quoteHash, requestKey: randomUUID() }, 201)).body;
    };
    const changes = [next(first), next(second)];
    const order = await create('18:00');
    for (const event of await Promise.all(changes)) assert.deepEqual(event, { venueId: f.venue.maCumSan });
    assert.equal((await guest.get(`/venues/${f.venue.maCumSan}/availability?date=${f.date}`)).body.courts.find(court => court.id === f.courts[0].maSan).slots.find(slot => slot.from === '18:00').state, 'HELD');
    const released = next(first);
    await guest.post(`/bookings/${order.id}/release`, { accessToken: order.guestAccessToken });
    await released;
    assert.equal((await guest.get(`/venues/${f.venue.maCumSan}/availability?date=${f.date}`)).body.courts.find(court => court.id === f.courts[0].maSan).slots.find(slot => slot.from === '18:00').state, 'AVAILABLE');
    const secondOrder = await create('18:30');
    await f.prisma.donDat.update({ where: { maDon: secondOrder.id }, data: { hanGiuCho: new Date(Date.now() - 2000) } });
    const expired = next(second);
    await guest.get(`/bookings/${secondOrder.id}`).set('X-Booking-Token', secondOrder.guestAccessToken);
    await expired;
    assert.equal((await f.prisma.donDat.findUnique({ where: { maDon: secondOrder.id } })).trangThai, 'EXPIRED');
  } finally { sockets.forEach(socket => socket.disconnect()); await f.cleanup(); }
});

test('owner applications atomically create a private venue, promote owner and publish after setup', { timeout: 30000 }, async (t) => {
  const f = await bookingFixture();
  const venues = [];
  try {
    await f.prisma.taiKhoan.update({ where: { maTaiKhoan: f.ids[1] }, data: { vaiTro: 'ADMIN' } });
    const applicant = await f.agent(f.users[0]), admin = await f.agent(f.users[1]), guest = await f.agent();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jTRkAAAAASUVORK5CYII=', 'base64');
    const upload = async actor => {
      const session = (await actor.refresh()).body;
      return actor.agent.post('/api/media/images').set('Origin', 'http://localhost:5173').set('X-CSRF-Token', session.csrfToken).attach('file', png, 'venue.png');
    };
    const image = await upload(applicant), foreign = await upload(admin);
    assert.equal(image.status, 201, JSON.stringify(image.body));
    assert.equal(foreign.status, 201);
    const payload = { name: f.tag + ' venue', address: '12/3 Đường số 5, phường Bình Thạnh, TP.HCM', phone: '+84 901234567', imageIds: [image.body.id] };
    const imageSession = (await applicant.refresh()).body;
    assert.equal((await applicant.agent.post('/api/media/images').set('Origin', 'http://localhost:5173').attach('file', png, 'venue.png')).status, 403);
    assert.equal((await applicant.agent.post('/api/media/images').set('Origin', 'http://localhost:5173').set('X-CSRF-Token', imageSession.csrfToken).attach('file', Buffer.from('<svg onload="alert(1)"></svg>'), 'fake.png')).status, 400);
    await applicant.post('/owner-applications', { ...payload, imageIds: [foreign.body.id] }, 400);
    await applicant.post('/owner-applications', { ...payload, latitude: 91 }, 400);
    await guest.post('/owner-applications', payload, 401);
    await t.test('pending applications support edits, reject stale reviews, cancellation and a fresh registration', async () => {
      const extraImage = await upload(applicant);
      const draft = { ...payload, imageIds: [extraImage.body.id] };
      const first = (await applicant.post('/owner-applications', draft, 201)).body;
      const outsiderUser = await f.prisma.taiKhoan.create({ data: { hoTen: 'Khách ngoài hồ sơ', email: `${f.tag}-outsider@example.invalid`, matKhauHash: f.users[0].matKhauHash, ngayXacThucEmail: new Date() } });
      f.ids.push(outsiderUser.maTaiKhoan);
      const outsider = await f.agent(outsiderUser);
      await outsider.post(`/owner-applications/${first.id}/cancel`, { version: 1 }, 404);
      await outsider.patch(`/owner-applications/${first.id}`, { ...draft, version: 1 }, 404);
      assert.equal((await outsider.get('/owner-applications')).body.total, 0);
      assert.equal((await applicant.agent.post(`/api/owner-applications/${first.id}/cancel`).set('Origin', 'http://localhost:5173').send({ version: 1 })).status, 403);
      await guest.post(`/owner-applications/${first.id}/cancel`, { version: 1 }, 401);
      await admin.post(`/owner-applications/${first.id}/cancel`, { version: 1 }, 403);
      await applicant.patch(`/owner-applications/${first.id}`, draft, 400);
      const edits = await Promise.all([
        applicant.patch(`/owner-applications/${first.id}`, { ...draft, version: 1, address: 'Địa chỉ mới từ tab thứ nhất' }, null),
        applicant.patch(`/owner-applications/${first.id}`, { ...draft, version: 1, address: 'Địa chỉ mới từ tab thứ hai' }, null),
      ]);
      assert.deepEqual(edits.map(r => r.status).sort(), [200, 409]);
      await admin.post(`/admin/owner-applications/${first.id}/review`, { decision: 'APPROVED', version: 1 }, 409);
      await applicant.post(`/owner-applications/${first.id}/cancel`, { version: 1 }, 409);
      await applicant.post(`/owner-applications/${first.id}/cancel`, { version: 2 });
      await applicant.post(`/owner-applications/${first.id}/cancel`, { version: 2 });
      await admin.post(`/admin/owner-applications/${first.id}/review`, { decision: 'APPROVED', version: 3 }, 409);
      await applicant.patch(`/owner-applications/${first.id}`, { ...draft, version: 3 }, 409);
      const cancelled = (await applicant.get('/owner-applications')).body;
      assert.equal(cancelled.activeApplication, null);
      assert.equal(cancelled.items[0].status, 'CANCELLED');
      assert.equal(cancelled.items[0].images.length, 1);
      assert.equal(cancelled.items[0].venueId, null);
      assert.equal((await f.prisma.taiKhoan.findUnique({ where: { maTaiKhoan: f.ids[0] } })).vaiTro, 'CUSTOMER');
    });
    const created = await applicant.post('/owner-applications', payload, 201);
    const id = created.body.id;
    assert.equal(created.body.status, 'PENDING');
    assert.equal(created.body.longitude, null);
    assert.equal(created.body.latitude, null);
    assert.equal((await applicant.get('/owner-applications')).body.items[0].longitude, null);
    // Historical applications with coordinates remain readable until resubmitted.
    await f.prisma.hoSoChuSan.update({ where: { maHoSo: id }, data: { kinhDo: 106.71, viDo: 10.801 } });
    assert.equal((await applicant.get('/owner-applications')).body.items[0].longitude, 106.71);
    await applicant.post('/owner-applications', payload, 409);
    await applicant.post(`/admin/owner-applications/${id}/review`, { decision: 'APPROVED' }, 403);
    await t.test('requests supplementary information without changing role or creating venue', async () => {
      await admin.post(`/admin/owner-applications/${id}/review`, { decision: 'NEEDS_CHANGES', version: 1 }, 400);
      await admin.post(`/admin/owner-applications/${id}/review`, { decision: 'NEEDS_CHANGES', version: 1, note: 'Bổ sung địa chỉ đầy đủ.' }, 201);
      assert.equal((await f.prisma.taiKhoan.findUnique({ where: { maTaiKhoan: f.ids[0] } })).vaiTro, 'CUSTOMER');
      assert.equal((await f.prisma.hoSoChuSan.findUnique({ where: { maHoSo: id } })).maCumSan, null);
      await applicant.patch(`/owner-applications/${id}`, { ...payload, version: 2, address: 'Địa chỉ đầy đủ sau bổ sung' });
      assert.equal((await applicant.get('/owner-applications')).body.items[0].longitude, null);
    });
    let venueId;
    await t.test('repeated approval creates one venue and changes role in the same transaction', async () => {
      const approved = await Promise.all([admin.post(`/admin/owner-applications/${id}/review`, { decision: 'APPROVED', version: 3 }, 201), admin.post(`/admin/owner-applications/${id}/review`, { decision: 'APPROVED', version: 3 }, 201)]);
      venueId = approved[0].body.venueId; venues.push(venueId);
      assert.equal(approved[1].body.venueId, venueId);
      const venue = await f.prisma.cumSan.findUnique({ where: { maCumSan: venueId } });
      assert.equal(venue.congKhai, false);
      assert.equal(venue.kinhDo, null);
      assert.equal(venue.viDo, null);
      assert.equal(venue.soDienThoaiLienHe, '0901234567');
      assert.equal((await applicant.refresh()).body.user, null);
      assert.equal((await f.prisma.taiKhoan.findUnique({ where: { maTaiKhoan: f.ids[0] } })).vaiTro, 'OWNER');
      assert.equal(await f.prisma.taiKhoanCumSan.count({ where: { maTaiKhoan: f.ids[0], maCumSan: venueId } }), 1);
    });
    const owner = await f.agent(f.users[0]);
    await owner.patch(`/owner-applications/${id}`, { ...payload, version: 4 }, 409);
    await owner.post(`/owner-applications/${id}/cancel`, { version: 4 }, 409);
    await owner.patch(`/management/venues/${f.venue.maCumSan}`, payload, 403);
    await t.test('private venue stays out of public APIs and cannot be booked', async () => {
      assert.equal((await guest.get(`/venues/${venueId}`)).status, 404);
      assert.equal((await guest.get(`/venues/${venueId}/availability?date=${f.date}`)).status, 404);
      assert(!(await guest.get(`/venues?q=${encodeURIComponent(payload.name)}`)).body.items.some(item => item.id === venueId));
      assert(!(await guest.get(`/venues/map?q=${encodeURIComponent(payload.name)}`)).body.items.some(item => item.id === venueId));
      assert.equal((await owner.get(`/management/venues/${venueId}`)).status, 200);
      await owner.patch(`/management/venues/${venueId}/publication`, { published: true }, 400);
    });
    await t.test('owner can configure court/price, publish and update venue details and images', async () => {
      const court = (await owner.post(`/management/venues/${venueId}/courts`, { name: 'Sân hồ sơ mới' }, 201)).body;
      await owner.post(`/management/venues/${venueId}/courts/${court.id}/prices`, { weekday: new Date(f.date + 'T00:00:00Z').getUTCDay(), from: '06:00', to: '23:00', hourlyRate: '70000' }, 201);
      await owner.patch(`/management/venues/${venueId}/publication`, { published: true });
      const detail = await guest.get(`/venues/${venueId}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.body.images.length, 1);
      const listed = (await guest.get(`/venues?q=${encodeURIComponent(payload.name)}`)).body.items.find(item => item.id === venueId);
      assert.equal(listed.coverImageUrl, detail.body.images[0].url);
      assert.equal(detail.body.phone, '0901234567');
      assert.equal(detail.body.kinhDo, null);
      assert.equal(detail.body.viDo, null);
      assert((await guest.get(`/venues?q=${encodeURIComponent(payload.name)}`)).body.items.some(item => item.id === venueId));
      assert(!(await guest.get(`/venues/map?q=${encodeURIComponent(payload.name)}`)).body.items.some(item => item.id === venueId));
      const photo = await guest.agent.get(detail.body.images[0].url);
      assert.equal(photo.status, 200);
      assert.match(photo.headers['content-type'], /image\/png/);
      // Changing other profile fields preserves a legacy pin; changing the address clears it.
      await f.prisma.cumSan.update({ where: { maCumSan: venueId }, data: { diaChi: payload.address, kinhDo: 106.71, viDo: 10.801 } });
      await owner.patch(`/management/venues/${venueId}`, { ...payload, name: payload.name + ' updated' });
      assert.equal((await guest.get(`/venues/${venueId}`)).body.name, payload.name + ' updated');
      assert.equal((await guest.get(`/venues/${venueId}`)).body.kinhDo, 106.71);
      const newAddress = '25/7 Nguyễn Văn Đậu & Hẻm #2, TP. Hồ Chí Minh';
      await owner.patch(`/management/venues/${venueId}`, { ...payload, address: newAddress });
      const moved = (await guest.get(`/venues/${venueId}`)).body;
      assert.equal(moved.address, newAddress);
      assert.equal(moved.kinhDo, null);
      assert.equal(moved.viDo, null);
      await owner.patch(`/management/venues/${venueId}/publication`, { published: true });
      assert.equal((await owner.get('/owner-applications')).body.items[0].name, payload.name);
      await owner.patch(`/management/venues/${venueId}/publication`, { published: false });
      assert.equal((await guest.get(`/venues/${venueId}`)).status, 404);
    });
    await t.test('selected coordinates survive application edit, approval and publishing onto the public map', async () => {
      const extraImage = await upload(owner);
      const picked = { ...payload, name: payload.name + ' map pin', imageIds: [extraImage.body.id], longitude: 106.7123456, latitude: 10.8012345 };
      const application = (await owner.post('/owner-applications', picked, 201)).body;
      assert.equal(application.longitude, picked.longitude);
      assert.equal(application.latitude, picked.latitude);
      await owner.patch(`/owner-applications/${application.id}`, { ...picked, version: 1, address: picked.address + ' amended' });
      const approved = (await admin.post(`/admin/owner-applications/${application.id}/review`, { version: 2, decision: 'APPROVED' }, 201)).body;
      const venueId = approved.venueId; venues.push(venueId);
      const court = (await owner.post(`/management/venues/${venueId}/courts`, { name: 'Sân có ghim' }, 201)).body;
      await owner.post(`/management/venues/${venueId}/courts/${court.id}/prices`, { weekday: new Date(f.date + 'T00:00:00Z').getUTCDay(), from: '06:00', to: '23:00', hourlyRate: '70000' }, 201);
      await owner.patch(`/management/venues/${venueId}/publication`, { published: true });
      const pin = (await guest.get(`/venues/map?q=${encodeURIComponent(picked.name)}`)).body.items.find(item => item.id === venueId);
      assert.equal(pin.kinhDo, picked.longitude);
      assert.equal(pin.viDo, picked.latitude);
      await owner.patch(`/management/venues/${venueId}`, { ...payload, longitude: 181, latitude: 10 }, 400);
      await owner.patch(`/management/venues/${venueId}`, { ...payload, longitude: 106.7 }, 400);
      await owner.patch(`/management/venues/${venueId}`, { ...payload, longitude: null, latitude: 10 }, 400);
      const retained = (await owner.get(`/management/venues/${venueId}`)).body;
      assert.equal(retained.kinhDo, picked.longitude);
      const moved = { ...picked, address: 'Địa chỉ mới gắn đúng vị trí mới', longitude: 106.8, latitude: 10.9 };
      await owner.patch(`/management/venues/${venueId}`, moved);
      assert.equal((await guest.get(`/venues/${venueId}`)).body.kinhDo, moved.longitude);
      await owner.patch(`/management/venues/${venueId}`, { ...moved, longitude: null, latitude: null });
      assert(!(await guest.get(`/venues/map?q=${encodeURIComponent(picked.name)}`)).body.items.some(item => item.id === venueId));
    });
    await t.test('cancel vs approval has one outcome and leaves an approved venue untouched', async () => {
      const extraImage = await upload(owner);
      const row = (await owner.post('/owner-applications', { ...payload, name: payload.name + ' race', imageIds: [extraImage.body.id] }, 201)).body;
      const [cancel, approve] = await Promise.all([
        owner.post(`/owner-applications/${row.id}/cancel`, { version: 1 }, null),
        admin.post(`/admin/owner-applications/${row.id}/review`, { version: 1, decision: 'APPROVED' }, null),
      ]);
      assert.deepEqual([cancel.status, approve.status].sort(), cancel.status === 200 ? [200, 409] : [201, 409]);
      const saved = await f.prisma.hoSoChuSan.findUnique({ where: { maHoSo: row.id } });
      assert.equal(saved.nguoiDangCho, null);
      if (approve.status === 201) {
        venues.push(saved.maCumSan);
        assert.equal(saved.trangThai, 'APPROVED');
        assert(saved.maCumSan);
      } else {
        assert.equal(saved.trangThai, 'CANCELLED');
        assert.equal(saved.maCumSan, null);
      }
    });
    await t.test('rejected/supplementary requests can be cancelled and active applications are visible across pages', async () => {
      for (const decision of ['REJECTED', 'NEEDS_CHANGES']) {
        const extraImage = await upload(owner);
        const row = (await owner.post('/owner-applications', { ...payload, imageIds: [extraImage.body.id] }, 201)).body;
        await admin.post(`/admin/owner-applications/${row.id}/review`, { version: 1, decision, note: 'Kiểm tra lại địa chỉ cơ sở.' }, 201);
        if (decision === 'REJECTED') {
          const otherImage = await upload(owner);
          const another = (await owner.post('/owner-applications', { ...payload, imageIds: [otherImage.body.id] }, 201)).body;
          await owner.patch(`/owner-applications/${row.id}`, { ...payload, imageIds: [extraImage.body.id], version: 2 }, 409);
          await owner.post(`/owner-applications/${another.id}/cancel`, { version: 1 });
          await owner.patch(`/owner-applications/${row.id}`, { ...payload, imageIds: [extraImage.body.id], version: 2 });
          await owner.post(`/owner-applications/${row.id}/cancel`, { version: 3 });
        } else await owner.post(`/owner-applications/${row.id}/cancel`, { version: 2 });
      }
      const extraImage = await upload(owner);
      const active = (await owner.post('/owner-applications', { ...payload, imageIds: [extraImage.body.id] }, 201)).body;
      await f.prisma.hoSoChuSan.createMany({ data: Array.from({ length: 12 }, () => ({ maNguoiGui: f.ids[0], tenCumSan: f.tag, diaChi: 'Hồ sơ lịch sử kiểm thử', soDienThoaiLienHe: '0901234567', trangThai: 'CANCELLED' })) });
      const page = (await owner.get('/owner-applications?page=1')).body;
      assert(!page.items.some(item => item.id === active.id));
      assert.equal(page.activeApplication.id, active.id);
      await owner.post('/owner-applications', payload, 409);
      assert.equal((await admin.get('/admin/owner-applications?status=CANCELLED')).status, 200);
      await owner.post(`/owner-applications/${active.id}/cancel`, { version: 1 });
    });
    await t.test('only admin deletes an unused venue and keeps its approved application', async () => {
      const path = `/management/venues/${venueId}`;
      await owner.delete(path, 403);
      await guest.delete(path, 401);
      await admin.delete(path);
      await admin.delete(path, 404);
      const application = await f.prisma.hoSoChuSan.findUniqueOrThrow({ where: { maHoSo: id } });
      assert.equal(application.trangThai, 'APPROVED');
      assert.equal(application.maCumSan, null);
    });
  } finally {
    const where = { maNguoiTai: { in: f.ids } };
    const images = await f.prisma.anhCumSan.findMany({ where });
    for (const image of images) await unlink(new URL('../uploads/' + image.tenTep, import.meta.url)).catch(() => {});
    await f.prisma.anhCumSan.deleteMany({ where });
    await f.prisma.hoSoChuSan.deleteMany({ where: { maNguoiGui: { in: f.ids } } });
    await f.prisma.taiKhoanCumSan.deleteMany({ where: { maTaiKhoan: { in: f.ids } } });
    await f.prisma.bangGia.deleteMany({ where: { san: { maCumSan: { in: venues } } } });
    await f.prisma.san.deleteMany({ where: { maCumSan: { in: venues } } });
    await f.prisma.cumSan.deleteMany({ where: { maCumSan: { in: venues } } });
    await f.cleanup();
  }
});

test('owner report separates payment dates, creation dates and confirmed play hours in Vietnam timezone', async () => {
  const f = await bookingFixture();
  try {
    await f.prisma.taiKhoan.update({ where: { maTaiKhoan: f.ids[0] }, data: { vaiTro: 'OWNER' } });
    await f.prisma.taiKhoanCumSan.create({ data: { maCumSan: f.venue.maCumSan, maTaiKhoan: f.ids[0] } });
    const owner = await f.agent(f.users[0]), customer = await f.agent(f.users[1]), guest = await f.agent();
    const path = `/management/venues/${f.venue.maCumSan}/reports`;
    assert.equal((await guest.get(path)).status, 401);
    assert.equal((await customer.get(path)).status, 403);
    await f.prisma.taiKhoan.update({ where: { maTaiKhoan: f.ids[1] }, data: { vaiTro: 'OWNER' } });
    assert.equal((await customer.get(path)).status, 403);
    await f.prisma.taiKhoan.update({ where: { maTaiKhoan: f.ids[1] }, data: { vaiTro: 'ADMIN' } });
    assert.equal((await customer.get(path)).status, 200);
    const createOrder = async (state, createdAt, amount, review = false) => {
      const order = await f.prisma.donDat.create({ data: { maTaiKhoan: f.ids[0], tenLienHe: 'Khách báo cáo', soDienThoaiLienHe: '0901234567', trangThai: state, ngayTao: new Date(createdAt), hanGiuCho: new Date('2030-01-02T06:00:00Z'), tongTien: amount, khoaYeuCauHash: randomBytes(32).toString('hex'), noiDungYeuCauHash: randomBytes(32).toString('hex'), chiTietDatSan: { create: [0, 1].map(index => ({ maSan: f.courts[index].maSan, batDau: new Date('2030-01-02T05:00:00Z'), ketThuc: new Date('2030-01-02T06:00:00Z'), donGiaGio: 35000, thanhTien: 35000, trangThai: state === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE' })) } } });
      await f.prisma.thanhToan.create({ data: { maDon: order.maDon, maYeuCau: 'ASB' + randomBytes(16).toString('hex'), khoaYeuCauHash: randomBytes(32).toString('hex'), congThanhToan: 'VNPAY', soTien: amount, trangThai: 'SUCCEEDED', trangThaiXuLy: review ? 'NEEDS_REVIEW' : 'APPLIED', thoiDiem: new Date('2030-01-01T17:00:00Z'), hanThanhToan: new Date('2030-01-02T06:00:00Z') } });
    };
    await createOrder('CONFIRMED', '2030-01-01T16:59:00Z', 70000);
    await createOrder('CANCELLED', '2030-01-01T17:00:00Z', 30000);
    await createOrder('EXPIRED', '2030-01-02T01:00:00Z', 10000, true);
    await customer.delete(`/management/venues/${f.venue.maCumSan}`, 409);
    const first = await owner.get(path + '?from=2030-01-01&to=2030-01-01');
    assert.equal(first.status, 200);
    assert.deepEqual(first.body.summary, { receivedAmount: '0.00', reviewAmount: '0.00', orderCount: 1, bookedMinutes: 0 });
    const second = await owner.get(path + '?from=2030-01-02&to=2030-01-02');
    assert.deepEqual(second.body.summary, { receivedAmount: '110000.00', reviewAmount: '10000.00', orderCount: 2, bookedMinutes: 120 });
    assert.equal(second.body.statuses.CANCELLED, 1);
    assert.equal((await owner.get(path + '?from=2030-01-03&to=2030-01-02')).status, 400);
    assert.equal((await owner.get(path + '?from=2030-02-30&to=2030-03-01')).status, 400);
    assert.equal((await owner.get(path + '?from=2030-01-01&to=2032-01-01')).status, 400);
    await f.prisma.taiKhoanCumSan.deleteMany({ where: { maTaiKhoan: f.ids[0] } });
    assert.equal((await owner.get(path)).status, 403);
  } finally {
    await f.prisma.taiKhoanCumSan.deleteMany({ where: { maTaiKhoan: { in: f.ids } } });
    await f.cleanup();
  }
});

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
