import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import request from 'supertest';
import { bookingFixture } from './booking-fixture.mjs';

test(
  'venue chat for Guest and Customer before any booking, with one assigned handler',
  { timeout: 60000 },
  async (t) => {
    const f = await bookingFixture();
    const sockets = [];
    try {
      const venueId = f.venue.maCumSan;
      const [customerUser, staffUser] = f.users;
      await f.prisma.taiKhoan.update({
        where: { maTaiKhoan: staffUser.maTaiKhoan },
        data: { vaiTro: 'STAFF' },
      });
      const extra = async (role, suffix, assigned) => {
        const row = await f.prisma.taiKhoan.create({
          data: {
            email: `${f.tag}-${suffix}@example.invalid`,
            hoTen: suffix,
            vaiTro: role,
            ngayXacThucEmail: new Date(),
            matKhauHash: staffUser.matKhauHash,
          },
        });
        f.ids.push(row.maTaiKhoan);
        if (assigned)
          await f.prisma.taiKhoanCumSan.create({
            data: { maTaiKhoan: row.maTaiKhoan, maCumSan: venueId },
          });
        return row;
      };
      await f.prisma.taiKhoanCumSan.create({
        data: { maTaiKhoan: staffUser.maTaiKhoan, maCumSan: venueId },
      });
      const ownerUser = await extra('OWNER', 'owner', true);
      const outsiderUser = await extra('STAFF', 'outsider', false);
      const adminUser = await extra('ADMIN', 'admin', false);
      async function browser(user) {
        const agent = request.agent(f.app.getHttpServer());
        const initial = await agent.get('/api/auth/session');
        let csrf = initial.body.csrfToken;
        let cookie = initial.headers['set-cookie']
          .map((x) => x.split(';')[0])
          .join('; ');
        async function post(path, body = {}) {
          const response = await agent
            .post('/api' + path)
            .set('Origin', 'http://localhost:5173')
            .set('X-CSRF-Token', csrf)
            .send(body);
          if (response.body.csrfToken) csrf = response.body.csrfToken;
          if (response.headers['set-cookie'])
            cookie = response.headers['set-cookie']
              .map((x) => x.split(';')[0])
              .join('; ');
          return response;
        }
        if (user)
          assert.equal(
            (
              await post('/auth/login', {
                method: 'email',
                identifier: user.email,
                password: f.password,
              })
            ).status,
            200,
          );
        return {
          post,
          cookie: () => cookie,
          get: (path, token) => {
            const call = agent.get('/api' + path);
            return token ? call.set('X-Chat-Token', token) : call;
          },
          agent,
        };
      }
      const guest = await browser(),
        customer = await browser(customerUser),
        staff = await browser(staffUser),
        owner = await browser(ownerUser),
        outsider = await browser(outsiderUser),
        admin = await browser(adminUser);
      const base = `/chat/venues/${venueId}/conversation`,
        inbox = `/management/venues/${venueId}/conversations`;
      const detail = (id) => `/chat/conversations/${id}`;
      const messages = (id) => `${detail(id)}/messages`;
      const body = (text, accessToken, requestKey = randomUUID()) => ({
        text,
        requestKey,
        ...(accessToken ? { accessToken } : {}),
      });
      let guestChat, customerChat;

      await t.test('Cancellation chat routes have been removed for customers and managers', async () => {
        for (const actor of [customer, staff, owner]) {
          const read = await actor.get('/bookings/1/cancellation/messages');
          const write = await actor.post('/bookings/1/cancellation/messages', { text: 'Legacy chat' });
          assert.equal(read.status, 404);
          assert.match(read.body.message, /^Cannot GET /);
          assert.equal(write.status, 404);
          assert.match(write.body.message, /^Cannot POST /);
        }
      });

      await t.test(
        'Guest opens without an order, retries safely and only the bearer token can read',
        async () => {
          assert.equal(
            (await guest.post(base, { requestKey: randomUUID() })).status,
            400,
          );
          const payload = {
            guestName: 'Khách trước khi đặt',
            requestKey: randomUUID(),
          };
          const calls = await Promise.all([
            guest.post(base, payload),
            guest.post(base, payload),
          ]);
          assert(
            calls.every((r) => r.status === 200),
            JSON.stringify(calls.map((r) => r.body)),
          );
          assert.equal(calls[0].body.id, calls[1].body.id);
          assert.equal(calls[0].body.accessToken, calls[1].body.accessToken);
          guestChat = calls[0].body;
          assert.match(guestChat.accessToken, /^[a-f0-9]{64}$/);
          assert.equal(guestChat.status, 'WAITING');
          assert.equal((await guest.get(detail(guestChat.id))).status, 404);
          assert.equal(
            (await guest.get(detail(guestChat.id), '0'.repeat(64))).status,
            404,
          );
          assert.equal(
            (await guest.get(detail(guestChat.id), guestChat.accessToken))
              .status,
            200,
          );
          assert.equal(
            (await customer.get(detail(guestChat.id), guestChat.accessToken))
              .status,
            404,
          );
          const saved = await f.prisma.hoiThoai.findUniqueOrThrow({
            where: { maHoiThoai: guestChat.id },
          });
          assert.notEqual(saved.maTruyCapHash, guestChat.accessToken);
          assert.equal(saved.maKhachHang, null);
          assert.equal(
            await f.prisma.donDat.count({
              where: {
                chiTietDatSan: {
                  some: { maSan: { in: f.courts.map((c) => c.maSan) } },
                },
              },
            }),
            0,
          );
        },
      );

      await t.test(
        'Customer has one conversation per venue across repeated opens and account history',
        async () => {
          assert.deepEqual((await customer.get(base)).body, { conversation: null });
          const result = await Promise.all([
            customer.post(base, { requestKey: randomUUID() }),
            customer.post(base, { requestKey: randomUUID() }),
          ]);
          assert(
            result.every((r) => r.status === 200),
            JSON.stringify(result.map((r) => r.body)),
          );
          customerChat = result[0].body;
          assert.equal(customerChat.id, result[1].body.id);
          assert.equal(customerChat.customerName, customerUser.hoTen);
          assert.equal(customerChat.accessToken, undefined);
          assert.equal((await customer.get(base)).body.conversation.id, customerChat.id);
          assert.equal(
            (await customer.get('/chat/conversations')).body.items[0].id,
            customerChat.id,
          );
          assert.equal((await guest.get(detail(customerChat.id))).status, 404);
          assert.equal(
            (await staff.post(base, { requestKey: randomUUID() })).status,
            403,
          );
        },
      );

      await t.test(
        'Legacy cancellation messages stay stored but never enter venue chat history',
        async () => {
          const startsAt = new Date(`${f.date}T06:00:00+07:00`);
          const legacyOrder = await f.prisma.donDat.create({
            data: {
              maTaiKhoan: customerUser.maTaiKhoan,
              tenLienHe: customerUser.hoTen,
              soDienThoaiLienHe: '0901234567',
              trangThai: 'CANCELLED',
              tongTien: 30000,
              hanGiuCho: new Date(),
              khoaYeuCauHash: randomUUID().replaceAll('-', '').repeat(2),
              noiDungYeuCauHash: 'a'.repeat(64),
              chiTietDatSan: {
                create: {
                  maSan: f.courts[0].maSan,
                  batDau: startsAt,
                  ketThuc: new Date(startsAt.getTime() + 1800000),
                  donGiaGio: 60000,
                  thanhTien: 30000,
                  trangThai: 'CANCELLED',
                },
              },
              tinNhan: {
                create: {
                  maNguoiGui: customerUser.maTaiKhoan,
                  maNguoiNhan: staffUser.maTaiKhoan,
                  noiDung: 'Nội dung riêng của chat hủy đơn cũ',
                },
              },
            },
          });
          const stored = await f.prisma.tinNhan.findFirstOrThrow({ where: { maDon: legacyOrder.maDon } });
          assert.equal(stored.maHoiThoai, null);
          assert.equal((await customer.get(messages(customerChat.id))).body.items.length, 0);
          assert.equal((await guest.get(messages(guestChat.id), guestChat.accessToken)).body.items.length, 0);
        },
      );

      await t.test(
        'Both assigned roles see waiting Guest/Customer chats; other roles cannot see the inbox',
        async () => {
          for (const actor of [staff, owner]) {
            const result = await actor.get(inbox);
            assert.equal(result.status, 200);
            assert.deepEqual(
              new Set(result.body.items.map((x) => x.id)),
              new Set([guestChat.id, customerChat.id]),
            );
            assert(
              !JSON.stringify(result.body).includes(guestChat.accessToken),
            );
            assert(!JSON.stringify(result.body).includes('maTruyCapHash'));
          }
          assert.equal((await guest.get(inbox)).status, 401);
          assert.equal((await customer.get(inbox)).status, 403);
          assert.equal((await outsider.get(inbox)).status, 404);
          assert.equal((await admin.get(inbox)).status, 403);
          assert.equal(
            (await staff.post(messages(guestChat.id), body('Chưa tiếp nhận')))
              .status,
            403,
          );
        },
      );

      await f.app.listen(0, '127.0.0.1');
      const url = await f.app.getUrl();
      const { io } = await import('socket.io-client');
      async function connect(actor, auth, origin = 'http://localhost:5173') {
        const socket = io(url + '/support', {
          path: '/api/booking-chat/socket.io',
          transports: ['websocket'],
          auth,
          extraHeaders: { Origin: origin, Cookie: actor.cookie() },
          autoConnect: false,
          reconnection: false,
        });
        sockets.push(socket);
        await new Promise((resolve, reject) => {
          socket.once('connect', resolve);
          socket.once('connect_error', reject);
          socket.connect();
        });
        return socket;
      }
      const updated = (socket) =>
        once(socket, 'support:updated', {
          signal: AbortSignal.timeout(4000),
        }).then(([event]) => event);
      const guestSocket = await connect(guest, {
        conversationId: guestChat.id,
        accessToken: guestChat.accessToken,
      });
      const staffInbox = await connect(staff, { venueId });
      const ownerInbox = await connect(owner, { venueId });

      await t.test(
        'A Guest message reaches both assigned inboxes in realtime before claim',
        async () => {
          const [toStaff, toOwner, result] = await Promise.all([
            updated(staffInbox),
            updated(ownerInbox),
            guest.post(
              messages(guestChat.id),
              body('Cho tôi hỏi giờ mở cửa?', guestChat.accessToken),
            ),
          ]);
          assert.equal(result.status, 201, JSON.stringify(result.body));
          assert.equal(toStaff.conversationId, guestChat.id);
          assert.equal(toOwner.conversationId, guestChat.id);
          const list = await guest.get(
            messages(guestChat.id),
            guestChat.accessToken,
          );
          assert.equal(list.body.items[0].text, 'Cho tôi hỏi giờ mở cửa?');
          const saved = await f.prisma.tinNhan.findUniqueOrThrow({
            where: { maTinNhan: list.body.items[0].id },
          });
          assert.equal(saved.maHoiThoai, guestChat.id);
          assert.equal(saved.maDon, null);
          assert.equal(saved.maNguoiGui, null);
          assert.equal(saved.maNguoiNhan, null);
        },
      );

      let winner, winnerUser, loser;
      await t.test(
        'Concurrent Staff/Owner claims have exactly one winner; only that handler can reply',
        async () => {
          const responses = await Promise.all([
            staff.post(`${detail(guestChat.id)}/claim`),
            owner.post(`${detail(guestChat.id)}/claim`),
          ]);
          assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
          const staffWon = responses[0].status === 200;
          winner = staffWon ? staff : owner;
          loser = staffWon ? owner : staff;
          winnerUser = staffWon ? staffUser : ownerUser;
          assert.equal(
            (await winner.post(`${detail(guestChat.id)}/claim`)).status,
            200,
          );
          assert.equal((await loser.get(detail(guestChat.id))).status, 404);
          assert.equal(
            (
              await loser.post(
                messages(guestChat.id),
                body('Không được trả lời'),
              )
            ).status,
            404,
          );
          assert(
            !(await loser.get(inbox)).body.items.some(
              (x) => x.id === guestChat.id,
            ),
          );
          const [event, sent] = await Promise.all([
            updated(guestSocket),
            winner.post(messages(guestChat.id), body('Sân mở cửa lúc 6 giờ.')),
          ]);
          assert.equal(sent.status, 201);
          assert.equal(event.conversationId, guestChat.id);
          const history = await guest.get(
            messages(guestChat.id),
            guestChat.accessToken,
          );
          assert.equal(history.body.items.at(-1).side, 'MANAGER');
          assert.equal(history.body.conversation.managerName, winnerUser.hoTen);
        },
      );

      await t.test(
        'Duplicate sends create one message; catch-up and older pagination recover history',
        async () => {
          const key = randomUUID(),
            payload = body('Tin gửi lại', guestChat.accessToken, key);
          const responses = await Promise.all([
            guest.post(messages(guestChat.id), payload),
            guest.post(messages(guestChat.id), payload),
          ]);
          assert(responses.every((r) => r.status === 201));
          assert.equal(responses[0].body.id, responses[1].body.id);
          assert.equal(
            (
              await guest.post(messages(guestChat.id), {
                ...payload,
                text: 'Nội dung khác',
              })
            ).status,
            409,
          );
          const recovered = await browser();
          assert.equal(
            (await recovered.get(detail(guestChat.id), guestChat.accessToken))
              .status,
            200,
          );
          assert.equal((await recovered.get(detail(guestChat.id))).status, 404);
          await f.prisma.tinNhan.createMany({
            data: Array.from({ length: 32 }, (_, i) => ({
              maHoiThoai: guestChat.id,
              phiaGui: 'CUSTOMER',
              tenNguoiGui: 'Khách',
              noiDung: `Lịch sử ${i}`,
              khoaYeuCau: randomUUID(),
            })),
          });
          const latest = (
            await guest.get(messages(guestChat.id), guestChat.accessToken)
          ).body;
          assert.equal(latest.items.length, 30);
          assert.equal(latest.hasMore, true);
          const older = (
            await guest.get(
              `${messages(guestChat.id)}?before=${latest.items[0].id}`,
              guestChat.accessToken,
            )
          ).body;
          assert(older.items.every((item) => item.id < latest.items[0].id));
          const catchup = (
            await guest.get(
              `${messages(guestChat.id)}?after=${responses[0].body.id}`,
              guestChat.accessToken,
            )
          ).body;
          assert.equal(catchup.items.length, 30);
          assert.equal(catchup.hasMore, true);
          assert.equal(
            (
              await guest.get(
                `${messages(guestChat.id)}?before=1&after=0`,
                guestChat.accessToken,
              )
            ).status,
            400,
          );
        },
      );

      await t.test(
        'Unauthenticated, wrong-origin, wrong-token and unrelated WebSockets are rejected',
        async () => {
          await assert.rejects(() =>
            connect(guest, { conversationId: customerChat.id }),
          );
          await assert.rejects(() =>
            connect(guest, {
              conversationId: guestChat.id,
              accessToken: '0'.repeat(64),
            }),
          );
          await assert.rejects(() =>
            connect(
              guest,
              {
                conversationId: guestChat.id,
                accessToken: guestChat.accessToken,
              },
              'https://untrusted.invalid',
            ),
          );
          await assert.rejects(() => connect(outsider, { venueId }));
        },
      );

      await t.test(
        'Revoked handlers cannot read/send; another assigned manager can take over',
        async () => {
          await f.prisma.taiKhoanCumSan.delete({
            where: {
              maTaiKhoan_maCumSan: {
                maTaiKhoan: winnerUser.maTaiKhoan,
                maCumSan: venueId,
              },
            },
          });
          assert.equal((await winner.get(detail(guestChat.id))).status, 404);
          assert.equal(
            (await winner.post(messages(guestChat.id), body('Đã mất quyền')))
              .status,
            404,
          );
          const remaining = winner === staff ? owner : staff;
          assert(
            (await remaining.get(inbox)).body.items.some(
              (x) => x.id === guestChat.id,
            ),
          );
          assert.equal(
            (await remaining.post(`${detail(guestChat.id)}/claim`)).status,
            200,
          );
          assert.equal(
            (
              await guest.post(
                messages(guestChat.id),
                body('Tiếp tục hỗ trợ', guestChat.accessToken),
              )
            ).status,
            201,
          );
        },
      );

      await t.test(
        'CSRF, invalid message lengths, hidden venues and send rate limits are enforced',
        async () => {
          assert.equal(
            (
              await guest.agent
                .post('/api' + messages(guestChat.id))
                .send(body('Không CSRF', guestChat.accessToken))
            ).status,
            403,
          );
          for (const text of ['', ' '.repeat(10), 'x'.repeat(1001)])
            assert.equal(
              (
                await guest.post(
                  messages(guestChat.id),
                  body(text, guestChat.accessToken),
                )
              ).status,
              400,
            );
          await f.prisma.cumSan.update({
            where: { maCumSan: venueId },
            data: { congKhai: false },
          });
          assert.equal(
            (
              await guest.post(base, {
                guestName: 'Khách',
                requestKey: randomUUID(),
              })
            ).status,
            404,
          );
          await f.prisma.cumSan.update({
            where: { maCumSan: venueId },
            data: { congKhai: true },
          });
          const fresh = (
            await guest.post(base, {
              guestName: 'Kiểm tra giới hạn',
              requestKey: randomUUID(),
            })
          ).body;
          const results = await Promise.all(
            Array.from({ length: 31 }, (_, i) =>
              guest.post(
                messages(fresh.id),
                body(`Tin ${i}`, fresh.accessToken),
              ),
            ),
          );
          assert.equal(results.filter((r) => r.status === 201).length, 30);
          assert.equal(results.filter((r) => r.status === 429).length, 1);
        },
      );
    } finally {
      for (const socket of sockets) socket.disconnect();
      await f.cleanup();
    }
  },
);
