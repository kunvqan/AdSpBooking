import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { bookingFixture } from './booking-fixture.mjs';

const origin = 'http://localhost:5173';

test(
  'chat for approved booking cancellations',
  { timeout: 30000 },
  async (t) => {
    const f = await bookingFixture();
    const sockets = [];
    try {
      const venueId = f.venue.maCumSan;
      const [customerUser, managerUser] = f.users;
      await f.prisma.taiKhoan.update({
        where: { maTaiKhoan: managerUser.maTaiKhoan },
        data: { vaiTro: 'STAFF' },
      });
      await f.prisma.taiKhoanCumSan.create({
        data: { maTaiKhoan: managerUser.maTaiKhoan, maCumSan: venueId },
      });
      const createOrder = (hour) =>
        f.prisma.donDat.create({
          data: {
            maTaiKhoan: customerUser.maTaiKhoan,
            tenLienHe: f.contact.contactName,
            soDienThoaiLienHe: f.contact.contactPhone,
            emailLienHe: f.contact.contactEmail,
            trangThai: 'CONFIRMED',
            tongTien: 35000,
            hanGiuCho: new Date(Date.now() + 600000),
            khoaYeuCauHash: randomBytes(32).toString('hex'),
            noiDungYeuCauHash: randomBytes(32).toString('hex'),
            chiTietDatSan: {
              create: {
                maSan: f.courts[0].maSan,
                batDau: new Date(`${f.date}T${hour}:00:00+07:00`),
                ketThuc: new Date(`${f.date}T${hour}:30:00+07:00`),
                donGiaGio: 70000,
                thanhTien: 35000,
              },
            },
          },
        });
      const order = await createOrder(18);
      const id = order.maDon;
      const messages = `/bookings/${id}/cancellation/messages`;
      const customer = await f.agent(customerUser);
      const manager = await f.agent(managerUser);
      await customer.post(
        `/bookings/${id}/cancellation`,
        { reason: 'Đổi lịch cá nhân' },
        201,
      );
      assert.equal((await customer.get(messages)).status, 404);
      await manager.post(
        `/management/venues/${venueId}/bookings/${id}/cancellation/decision`,
        {
          decision: 'APPROVED',
        },
      );
      const history = await customer.get(messages);
      assert.equal(history.status, 200);
      assert.deepEqual(history.body.items, []);
      await f.app.listen(0, '127.0.0.1');
      const url = await f.app.getUrl();
      const { io } = await import('socket.io-client');
      async function cookieFor(actor, user) {
        await actor.refresh();
        const login = await actor.post('/auth/login', {
          method: 'email',
          identifier: user.email,
          password: f.password,
        });
        return login.headers['set-cookie']
          .map((value) => value.split(';')[0])
          .join('; ');
      }
      async function connect(cookie, bookingId = id, requestOrigin = origin) {
        const socket = io(url, {
          path: '/api/booking-chat/socket.io',
          transports: ['websocket'],
          auth: { bookingId },
          extraHeaders: { Origin: requestOrigin, Cookie: cookie },
          reconnection: false,
          autoConnect: false,
        });
        sockets.push(socket);
        await new Promise((resolve, reject) => {
          socket.once('connect', resolve);
          socket.once('connect_error', reject);
          socket.connect();
        });
        return socket;
      }
      function nextMessage(socket) {
        return once(socket, 'chat:message', {
          signal: AbortSignal.timeout(3000),
        }).then(([message]) => message);
      }
      const customerCookie = await cookieFor(customer, customerUser);
      const managerCookie = await cookieFor(manager, managerUser);
      const customerSocket = await connect(customerCookie);
      const managerSocket = await connect(managerCookie);
      let lastId;
      await t.test(
        'saves and pushes messages in both directions without refreshing',
        async () => {
          const [incoming, sent] = await Promise.all([
            nextMessage(managerSocket),
            customer.post(messages, { text: '  Chào nhân viên!  ' }, 201),
          ]);
          assert.deepEqual(incoming, sent.body);
          assert.equal(sent.body.text, 'Chào nhân viên!');
          const [reply, answered] = await Promise.all([
            nextMessage(customerSocket),
            manager.post(messages, { text: 'Mình đã nhận được.' }, 201),
          ]);
          assert.deepEqual(reply, answered.body);
          const all = [sent.body, answered.body];
          assert.deepEqual((await customer.get(messages)).body.items, all);
          assert.deepEqual(
            (await customer.get(messages + '?after=0')).body.items,
            all,
          );
          lastId = answered.body.id;
        },
      );

      const ownerUser = await f.prisma.taiKhoan.create({
        data: {
          hoTen: 'Chủ sân kiểm thử',
          email: `${f.tag}-owner@example.invalid`,
          matKhauHash: customerUser.matKhauHash,
          ngayXacThucEmail: new Date(),
          vaiTro: 'OWNER',
        },
      });
      f.ids.push(ownerUser.maTaiKhoan);
      await f.prisma.taiKhoanCumSan.create({
        data: { maTaiKhoan: ownerUser.maTaiKhoan, maCumSan: venueId },
      });
      const owner = await f.agent(ownerUser);
      const ownerCookie = await cookieFor(owner, ownerUser);
      const managed = `/management/venues/${venueId}/bookings`;
      await t.test(
        'blocks other staff, guests, untrusted origins, and invalid input',
        async () => {
          const guest = await f.agent();
          assert.equal((await guest.get(messages)).status, 401);
          assert.equal((await owner.get(messages)).status, 404);
          await owner.post(messages, { text: 'Không thuộc cuộc chat' }, 404);
          assert.equal(
            (await owner.get(`${managed}/${id}`)).body.canOpenCancellationChat,
            false,
          );
          assert.equal(
            (await manager.get(`${managed}/${id}`)).body
              .canOpenCancellationChat,
            true,
          );
          for (const connection of [
            () => connect(ownerCookie),
            () => connect(''),
            () => connect(customerCookie, id, 'https://untrusted.example'),
            () => connect(customerCookie, 2147483647),
          ])
            await assert.rejects(connection, /Không thể truy cập cuộc chat/);
          await customer.post(messages, { text: '  ' }, 400);
          await customer.post(messages, { text: 'a'.repeat(1001) }, 400);
          await customer.post(
            messages,
            { text: 'Xin chào', recipientId: 123 },
            400,
          );
        },
      );

      await t.test(
        'opens for the owner if they approve and never opens for a rejected request',
        async () => {
          const pending = await createOrder(19);
          await customer.post(
            `/bookings/${pending.maDon}/cancellation`,
            { reason: 'Không thể tới' },
            201,
          );
          const path = `/bookings/${pending.maDon}/cancellation/messages`;
          await assert.rejects(
            () => connect(customerCookie, pending.maDon),
            /Không thể truy cập cuộc chat/,
          );
          await owner.post(
            `${managed}/${pending.maDon}/cancellation/decision`,
            { decision: 'APPROVED' },
          );
          const ownerSocket = await connect(ownerCookie, pending.maDon);
          const [incoming, sent] = await Promise.all([
            nextMessage(ownerSocket),
            customer.post(path, { text: 'Chào chủ sân' }, 201),
          ]);
          assert.deepEqual(incoming, sent.body);
          assert.equal((await manager.get(path)).status, 404);
          const rejected = await createOrder(20);
          await customer.post(
            `/bookings/${rejected.maDon}/cancellation`,
            { reason: 'Có việc bận' },
            201,
          );
          await owner.post(
            `${managed}/${rejected.maDon}/cancellation/decision`,
            { decision: 'REJECTED' },
          );
          assert.equal(
            (
              await customer.get(
                `/bookings/${rejected.maDon}/cancellation/messages`,
              )
            ).status,
            404,
          );
          await assert.rejects(
            () => connect(customerCookie, rejected.maDon),
            /Không thể truy cập cuộc chat/,
          );
        },
      );

      await t.test(
        'recovers missed messages and blocks delivery after logout',
        async () => {
          customerSocket.disconnect();
          const sent = await manager.post(
            messages,
            { text: 'Tin lúc khách ngoại tuyến' },
            201,
          );
          const reconnected = await connect(customerCookie);
          assert.deepEqual(
            (await customer.get(`${messages}?after=${lastId}`)).body.items,
            [sent.body],
          );
          await manager.post('/auth/logout');
          const delivered = [];
          managerSocket.on('chat:message', (message) =>
            delivered.push(message),
          );
          const [incoming, finalMessage] = await Promise.all([
            nextMessage(reconnected),
            customer.post(messages, { text: 'Đã đăng nhập lại' }, 201),
            once(managerSocket, 'disconnect', {
              signal: AbortSignal.timeout(3000),
            }),
          ]);
          assert.deepEqual(incoming, finalMessage.body);
          assert.deepEqual(delivered, []);
          assert.equal((await manager.get(messages)).status, 401);
          await assert.rejects(
            () => connect(managerCookie),
            /Không thể truy cập cuộc chat/,
          );
        },
      );

      await t.test(
        'keeps history read-only while the approver is blocked and rejects their old session',
        async () => {
          const cookie = await cookieFor(manager, managerUser);
          await f.prisma.taiKhoan.update({
            where: { maTaiKhoan: managerUser.maTaiKhoan },
            data: { biKhoa: true, phienBanXacThuc: { increment: 1 } },
          });
          try {
            const history = await customer.get(messages);
            assert.equal(history.status, 200);
            assert.equal(history.body.canSend, false);
            assert.equal(history.body.items.length, 4);
            await customer.post(
              messages,
              { text: 'Không gửi tới người bị khóa' },
              403,
            );
            assert.equal((await manager.get(messages)).status, 401);
            await assert.rejects(
              () => connect(cookie),
              /Không thể truy cập cuộc chat/,
            );
          } finally {
            await f.prisma.taiKhoan.update({
              where: { maTaiKhoan: managerUser.maTaiKhoan },
              data: { biKhoa: false, phienBanXacThuc: { increment: 1 } },
            });
          }
          assert.equal((await customer.get(messages)).body.canSend, true);
          assert.equal((await manager.get(messages)).status, 401);
        },
      );

      await t.test(
        'leaves chat history read-only when the approver loses assignment',
        async () => {
          const cookie = await cookieFor(manager, managerUser);
          await connect(cookie);
          await f.prisma.taiKhoanCumSan.deleteMany({
            where: { maTaiKhoan: managerUser.maTaiKhoan, maCumSan: venueId },
          });
          const history = await customer.get(messages);
          assert.equal(history.status, 200);
          assert.equal(history.body.canSend, false);
          assert.equal(history.body.items.length, 4);
          await customer.post(messages, { text: 'Không gửi được' }, 403);
          assert.equal((await manager.get(messages)).status, 404);
          await assert.rejects(
            () => connect(cookie),
            /Không thể truy cập cuộc chat/,
          );
        },
      );
    } finally {
      for (const socket of sockets) socket.disconnect();
      await f.prisma.taiKhoanCumSan.deleteMany({
        where: { maTaiKhoan: { in: f.ids } },
      });
      await f.cleanup();
    }
  },
);
