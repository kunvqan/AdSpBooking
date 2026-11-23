import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomInt } from 'node:crypto';
import { GoogleIdentityService } from '../dist/auth/google/google-identity.service.js';
import { MailService } from '../dist/mail/mail.service.js';
import { AccessService } from '../dist/users/access.service.js';
import { bookingFixture } from './booking-fixture.mjs';

test(
  'admin manages account details, profiles, suspension and deletion without losing history',
  { timeout: 60000 },
  async (t) => {
    const f = await bookingFixture();
    try {
      await f.prisma.taiKhoan.update({
        where: { maTaiKhoan: f.ids[0] },
        data: { vaiTro: 'ADMIN' },
      });
      const admin = await f.agent(f.users[0]),
        customer = await f.agent(f.users[1]),
        guest = await f.agent();
      const targetId = f.ids[1],
        adminId = f.ids[0];
      let sequence = 0;
      const createUser = async (role) => {
        const user = await f.prisma.taiKhoan.create({
          data: {
            hoTen: 'Tài khoản kiểm thử',
            email: `${f.tag}-admin-${sequence++}@example.invalid`,
            matKhauHash: f.users[0].matKhauHash,
            ngayXacThucEmail: new Date(),
            vaiTro: role,
          },
        });
        f.ids.push(user.maTaiKhoan);
        return user;
      };
      const detail = async (id) => {
        const r = await admin.get(`/admin/users/${id}`);
        assert.equal(r.status, 200, JSON.stringify(r.body));
        return r.body;
      };
      const status = async (id, blocked, expected = 200) =>
        admin.patch(
          `/admin/users/${id}/status`,
          {
            blocked,
            ...(blocked ? { reason: 'Khóa tài khoản kiểm thử.' } : {}),
            version: (await detail(id)).version,
          },
          expected,
        );
      const remove = async (id, body, expected = 200, actor = admin) => {
        const session = (await actor.refresh()).body;
        const r = await actor.agent
          .delete(`/api/admin/users/${id}`)
          .set('Origin', 'http://localhost:5173')
          .set('X-CSRF-Token', session.csrfToken)
          .send(body);
        assert.equal(r.status, expected, JSON.stringify(r.body));
        return r;
      };
      const ownerUser = await createUser('OWNER'),
        staffUser = await createUser('STAFF'),
        backupUser = await createUser('OWNER');
      const owner = await f.agent(ownerUser),
        staff = await f.agent(staffUser);

      await t.test(
        'requires admin and CSRF and does not expose passwords or Google IDs',
        async () => {
          for (const actor of [guest, customer, owner, staff]) {
            const code = actor === guest ? 401 : 403;
            assert.equal(
              (await actor.get(`/admin/users/${targetId}`)).status,
              code,
            );
            await actor.patch(
              `/admin/users/${targetId}/profile`,
              { name: 'Không được sửa', version: 1 },
              code,
            );
            await actor.patch(
              `/admin/users/${targetId}/status`,
              { blocked: true, reason: 'Không được khóa', version: 1 },
              code,
            );
            await remove(
              targetId,
              { version: 1, confirmationEmail: f.users[1].email },
              code,
              actor,
            );
          }
          assert.equal(
            (
              await admin.agent
                .patch(`/api/admin/users/${targetId}/status`)
                .set('Origin', 'http://localhost:5173')
                .send({ blocked: true, reason: 'Không có CSRF', version: 1 })
            ).status,
            403,
          );
          assert.equal(
            (
              await admin.agent
                .delete(`/api/admin/users/${targetId}`)
                .set('Origin', 'http://localhost:5173')
                .send({ version: 1, confirmationEmail: f.users[1].email })
            ).status,
            403,
          );
          const data = await detail(targetId);
          assert.equal(data.canDelete, true);
          assert.equal(data.blocked, false);
          assert(!JSON.stringify(data).includes('matKhauHash'));
          assert(!JSON.stringify(data).includes('googleId'));
          assert(!JSON.stringify(data).includes(f.users[1].matKhauHash));
          assert.equal(
            (await admin.get('/admin/users/2147483647')).status,
            404,
          );
          assert.equal(
            (await admin.get('/admin/users?status=unknown')).status,
            400,
          );
          assert.equal(
            (await admin.get('/admin/users?role=unknown')).status,
            400,
          );
        },
      );
      await t.test(
        'normalizes profiles, rejects protected fields and stale updates, revokes sessions',
        async () => {
          const phone = '09' + randomInt(10000000, 100000000);
          const before = await detail(targetId);
          await admin.patch(`/admin/users/${targetId}/profile`, {
            name: '  Khách được sửa  ',
            phone: '+84 ' + phone.slice(1),
            version: before.version,
          });
          const updated = await detail(targetId);
          assert.equal(updated.name, 'Khách được sửa');
          assert.equal(updated.phone, phone);
          assert.equal(updated.email, f.users[1].email);
          assert.equal(updated.role, 'CUSTOMER');
          assert.equal((await customer.refresh()).body.user, null);
          await admin.patch(
            `/admin/users/${targetId}/profile`,
            { name: 'Tên từ tab cũ', version: before.version },
            409,
          );
          for (const extra of [
            { email: 'new@example.invalid' },
            { role: 'ADMIN' },
            { password: 'newpassword' },
            { blocked: true },
            { googleId: 'fake' },
          ])
            await admin.patch(
              `/admin/users/${targetId}/profile`,
              { name: 'Không được sửa', version: updated.version, ...extra },
              400,
            );
          await admin.patch(
            `/admin/users/${targetId}/profile`,
            { name: 'A', version: updated.version },
            400,
          );
          await admin.patch(
            `/admin/users/${targetId}/profile`,
            { name: 'Khách mới', phone: '123', version: updated.version },
            400,
          );
          await admin.patch(
            `/admin/users/${staffUser.maTaiKhoan}/profile`,
            {
              name: 'Nhân viên',
              phone,
              version: (await detail(staffUser.maTaiKhoan)).version,
            },
            409,
          );
          const current = await f.agent(f.users[1]);
          await current.patch('/users/me', { name: 'Khách tự sửa hồ sơ' });
          await admin.patch(
            `/admin/users/${targetId}/profile`,
            { name: 'Không ghi đè', version: updated.version },
            409,
          );
          const latest = await detail(targetId);
          const raced = await Promise.all(
            ['Tab một', 'Tab hai'].map((name) =>
              admin.patch(
                `/admin/users/${targetId}/profile`,
                { name, phone: '', version: latest.version },
                null,
              ),
            ),
          );
          assert.deepEqual(raced.map((r) => r.status).sort(), [200, 409]);
          assert.equal((await detail(targetId)).phone, null);
        },
      );
      await t.test(
        'lock blocks password, Google, old sessions and old reset tickets; unlock needs fresh login',
        async () => {
          const active = await f.agent(f.users[1]),
            resetClient = await f.agent();
          const mail = f.app.get(MailService);
          let otp,
            sent = 0;
          mail.sendOtp = async (email, code) => {
            assert.equal(email, f.users[1].email);
            otp = code;
            sent++;
          };
          const challenge = (
            await resetClient.post('/auth/forgot-password', {
              email: f.users[1].email,
            })
          ).body;
          const reset = (
            await resetClient.post('/auth/otp/verify', {
              challengeId: challenge.challengeId,
              code: otp,
            })
          ).body;
          const before = await detail(targetId);
          await admin.patch(
            `/admin/users/${targetId}/status`,
            { blocked: true, version: before.version },
            400,
          );
          await status(targetId, true);
          assert.equal((await active.refresh()).body.user, null);
          await active.patch(
            '/users/me',
            { name: 'Không được sửa khi khóa' },
            401,
          );
          await guest.post(
            '/auth/login',
            {
              method: 'email',
              identifier: f.users[1].email,
              password: f.password,
            },
            403,
          );
          await resetClient.post(
            '/auth/reset-password',
            {
              resetToken: reset.resetToken,
              password: 'new-password-1234',
              confirmPassword: 'new-password-1234',
            },
            400,
          );
          const count = sent;
          await guest.post('/auth/forgot-password', {
            email: f.users[1].email,
          });
          assert.equal(sent, count);
          const google = f.app.get(GoogleIdentityService);
          const verify = google.verify.bind(google),
            configured = google.isConfigured.bind(google);
          google.isConfigured = () => true;
          google.verify = async () => ({
            googleId: f.tag + '-google',
            email: f.users[1].email,
            name: 'Google bị khóa',
            emailAuthoritative: true,
          });
          try {
            for (const linked of [true, false]) {
              await f.prisma.taiKhoan.update({
                where: { maTaiKhoan: targetId },
                data: { googleId: linked ? f.tag + '-google' : null },
              });
              const nonce = (await guest.get('/auth/google/challenge')).body
                .nonce;
              await guest.post(
                '/auth/google',
                { nonce, credential: 'test-only-credential' },
                403,
              );
            }
          } finally {
            google.verify = verify;
            google.isConfigured = configured;
          }
          const rows = (
            await admin.get(
              `/admin/users?q=${f.tag}&status=blocked&role=CUSTOMER`,
            )
          ).body.items;
          assert(rows.some((row) => row.id === targetId));
          assert(rows.every((row) => row.blocked && row.role === 'CUSTOMER'));
          const locked = await detail(targetId);
          assert(locked.blockReason);
          assert(locked.blockedAt);
          await status(targetId, false);
          assert.equal((await active.refresh()).body.user, null);
          const fresh = await f.agent(f.users[1]);
          assert.equal((await fresh.refresh()).body.user.id, targetId);
          assert.equal((await detail(targetId)).blockReason, null);
        },
      );
      await t.test(
        'cannot lock self, remove self or orphan an assigned venue; a valid backup owner permits changes',
        async () => {
          await status(adminId, true, 409);
          await remove(
            adminId,
            {
              version: (await detail(adminId)).version,
              confirmationEmail: f.users[0].email,
            },
            409,
          );
          await f.prisma.taiKhoanCumSan.create({
            data: {
              maTaiKhoan: ownerUser.maTaiKhoan,
              maCumSan: f.venue.maCumSan,
            },
          });
          await status(ownerUser.maTaiKhoan, true, 409);
          await admin.patch(
            `/admin/users/${ownerUser.maTaiKhoan}/access`,
            { role: 'CUSTOMER', venueIds: [] },
            409,
          );
          await admin.patch(
            `/admin/users/${ownerUser.maTaiKhoan}/access`,
            { role: 'OWNER', venueIds: [] },
            409,
          );
          await admin.patch(`/admin/users/${backupUser.maTaiKhoan}/access`, {
            role: 'OWNER',
            venueIds: [f.venue.maCumSan],
          });
          await status(ownerUser.maTaiKhoan, true);
          assert.equal((await owner.refresh()).body.user, null);
          await status(backupUser.maTaiKhoan, true, 409);
          await status(ownerUser.maTaiKhoan, false);
          await admin.patch(`/admin/users/${ownerUser.maTaiKhoan}/access`, {
            role: 'STAFF',
            venueIds: [f.venue.maCumSan],
          });
          assert.equal((await detail(ownerUser.maTaiKhoan)).role, 'STAFF');
          assert.equal((await detail(ownerUser.maTaiKhoan)).canDelete, false);
        },
      );
      await t.test(
        'deletes only unused accounts with matching confirmation and keeps booking/payment history intact',
        async () => {
          const unused = await createUser('CUSTOMER'),
            unusedSession = await f.agent(unused);
          const first = await detail(unused.maTaiKhoan);
          await remove(
            unused.maTaiKhoan,
            { version: first.version, confirmationEmail: f.users[1].email },
            400,
          );
          await admin.patch(`/admin/users/${unused.maTaiKhoan}/profile`, {
            name: 'Thông tin mới',
            version: first.version,
          });
          await remove(
            unused.maTaiKhoan,
            { version: first.version, confirmationEmail: unused.email },
            409,
          );
          await remove(unused.maTaiKhoan, {
            version: (await detail(unused.maTaiKhoan)).version,
            confirmationEmail: unused.email,
          });
          assert.equal((await unusedSession.refresh()).body.user, null);
          assert.equal(
            await f.prisma.taiKhoan.findUnique({
              where: { maTaiKhoan: unused.maTaiKhoan },
            }),
            null,
          );
          const order = await f.prisma.donDat.create({
            data: {
              maTaiKhoan: targetId,
              tenLienHe: f.contact.contactName,
              soDienThoaiLienHe: f.contact.contactPhone,
              trangThai: 'CONFIRMED',
              tongTien: 35000,
              hanGiuCho: new Date(Date.now() + 600000),
              khoaYeuCauHash: randomBytes(32).toString('hex'),
              noiDungYeuCauHash: randomBytes(32).toString('hex'),
              chiTietDatSan: {
                create: {
                  maSan: f.courts[0].maSan,
                  batDau: new Date(f.date + 'T18:00:00+07:00'),
                  ketThuc: new Date(f.date + 'T18:30:00+07:00'),
                  donGiaGio: 70000,
                  thanhTien: 35000,
                },
              },
            },
          });
          await f.prisma.thanhToan.create({
            data: {
              maDon: order.maDon,
              maYeuCau: 'ASB' + randomBytes(16).toString('hex'),
              khoaYeuCauHash: randomBytes(32).toString('hex'),
              congThanhToan: 'VNPAY',
              soTien: 35000,
              trangThai: 'SUCCEEDED',
              trangThaiXuLy: 'APPLIED',
              hanThanhToan: new Date(Date.now() + 600000),
            },
          });
          const linked = await detail(targetId);
          assert.equal(linked.canDelete, false);
          await remove(
            targetId,
            { version: linked.version, confirmationEmail: f.users[1].email },
            409,
          );
          await status(targetId, true);
          assert.equal(
            (
              await f.prisma.donDat.findUnique({
                where: { maDon: order.maDon },
              })
            ).trangThai,
            'CONFIRMED',
          );
          assert.equal(
            (
              await f.prisma.thanhToan.findFirst({
                where: { maDon: order.maDon },
              })
            ).trangThai,
            'SUCCEEDED',
          );
          const applicant = await f.prisma.hoSoChuSan.create({
            data: {
              maNguoiGui: targetId,
              nguoiDangCho: targetId,
              tenCumSan: f.tag,
              diaChi: 'Địa chỉ hồ sơ bị khóa',
              soDienThoaiLienHe: '0901234567',
            },
          });
          await admin.post(
            `/admin/owner-applications/${applicant.maHoSo}/review`,
            { decision: 'APPROVED', version: 1 },
            409,
          );
          await status(targetId, false);
        },
      );
      await t.test(
        'locking an applicant and approving their venue cannot both succeed from an old account version',
        async () => {
          const applicant = await createUser('CUSTOMER');
          const account = await detail(applicant.maTaiKhoan);
          const application = await f.prisma.hoSoChuSan.create({
            data: {
              maNguoiGui: applicant.maTaiKhoan,
              nguoiDangCho: applicant.maTaiKhoan,
              tenCumSan: f.tag + '-approval-race',
              diaChi: 'Địa điểm kiểm thử duyệt và khóa đồng thời',
              soDienThoaiLienHe: '0901234567',
              anh: {
                create: {
                  maNguoiTai: applicant.maTaiKhoan,
                  tenTep: f.tag + '.png',
                  duongDan: '/uploads/test-only-not-a-file.png',
                },
              },
            },
          });
          const raced = await Promise.all([
            admin.patch(
              `/admin/users/${applicant.maTaiKhoan}/status`,
              {
                blocked: true,
                reason: 'Kiểm tra đồng thời',
                version: account.version,
              },
              null,
            ),
            admin.post(
              `/admin/owner-applications/${application.maHoSo}/review`,
              { decision: 'APPROVED', version: application.phienBan },
              null,
            ),
          ]);
          assert.equal(
            raced.filter(
              (result) => result.status === 200 || result.status === 201,
            ).length,
            1,
            JSON.stringify(raced.map((result) => result.body)),
          );
          assert.equal(
            raced.filter((result) => result.status === 409).length,
            1,
            JSON.stringify(raced.map((result) => result.body)),
          );
          const latest = await detail(applicant.maTaiKhoan);
          const reviewed = await f.prisma.hoSoChuSan.findUnique({
            where: { maHoSo: application.maHoSo },
          });
          assert.equal(latest.version, account.version + 1);
          assert.equal(latest.blocked, latest.role === 'CUSTOMER');
          assert.equal(
            reviewed.trangThai,
            latest.blocked ? 'PENDING' : 'APPROVED',
          );
          assert.equal(Boolean(reviewed.maCumSan), !latest.blocked);
        },
      );
      await t.test(
        'last-active-admin policy and concurrent demotions cannot remove all acting administrators',
        async () => {
          const access = f.app.get(AccessService);
          const account = await f.prisma.taiKhoan.findUnique({
            where: { maTaiKhoan: adminId },
          });
          // Exercise the zero-alternative boundary without changing real local administrators.
          await assert.rejects(
            () =>
              access.protectAdmin(
                { taiKhoan: { count: async () => 0 } },
                account,
                'CUSTOMER',
                false,
              ),
            (error) => error.getStatus() === 409,
          );
          const peer = await createUser('ADMIN'),
            peerAgent = await f.agent(peer);
          const versions = [
            (await detail(adminId)).version,
            (await detail(peer.maTaiKhoan)).version,
          ];
          const raced = await Promise.all([
            admin.patch(
              `/admin/users/${peer.maTaiKhoan}/access`,
              { role: 'CUSTOMER', venueIds: [], version: versions[1] },
              null,
            ),
            peerAgent.patch(
              `/admin/users/${adminId}/access`,
              { role: 'CUSTOMER', venueIds: [], version: versions[0] },
              null,
            ),
          ]);
          assert.equal(raced.filter((r) => r.status === 200).length, 1);
          assert(
            raced.every((r) => [200, 401, 403].includes(r.status)),
            JSON.stringify(raced.map((r) => r.body)),
          );
          assert.equal(
            await f.prisma.taiKhoan.count({
              where: {
                maTaiKhoan: { in: [adminId, peer.maTaiKhoan] },
                vaiTro: 'ADMIN',
                biKhoa: false,
              },
            }),
            1,
          );
        },
      );
    } finally {
      const createdVenues = await f.prisma.hoSoChuSan.findMany({
        where: { maNguoiGui: { in: f.ids }, maCumSan: { not: null } },
        select: { maCumSan: true },
      });
      await f.prisma.anhCumSan.deleteMany({
        where: { maNguoiTai: { in: f.ids } },
      });
      await f.prisma.hoSoChuSan.deleteMany({
        where: { maNguoiGui: { in: f.ids } },
      });
      await f.prisma.taiKhoanCumSan.deleteMany({
        where: { maTaiKhoan: { in: f.ids } },
      });
      await f.prisma.cumSan.deleteMany({
        where: { maCumSan: { in: createdVenues.map((row) => row.maCumSan) } },
      });
      await f.cleanup();
    }
  },
);

test('account updates and password changes with real MySQL/Redis', async (t) => {
  const f = await bookingFixture();
  const phone = '09' + randomInt(10000000, 100000000);
  const otherPhone = '08' + randomInt(10000000, 100000000);
  const newPassword = f.password + '-new';
  try {
    const customer = await f.agent(f.users[0]);
    const secondSession = await f.agent(f.users[0]);
    const other = await f.agent(f.users[1]);
    const guest = await f.agent();
    const profile = async (agent, body, status = 200) => {
      const session = (await agent.refresh()).body;
      const result = await agent.agent
        .patch('/api/users/me')
        .set('Origin', 'http://localhost:5173')
        .set('X-CSRF-Token', session.csrfToken)
        .send(body);
      assert.equal(result.status, status, JSON.stringify(result.body));
      return result;
    };
    const change = (
      currentPassword,
      password = newPassword,
      confirmPassword = password,
    ) => ({
      currentPassword,
      password,
      confirmPassword,
    });

    await t.test('requires login and CSRF for both mutations', async () => {
      await profile(guest, { name: 'Khách', phone }, 401);
      await guest.post('/auth/change-password', change(f.password), 401);
      assert.equal(
        (
          await customer.agent
            .patch('/api/users/me')
            .set('Origin', 'http://localhost:5173')
            .send({ name: 'Khách', phone })
        ).status,
        403,
      );
      assert.equal(
        (
          await customer.agent
            .post('/api/auth/change-password')
            .set('Origin', 'http://localhost:5173')
            .send(change(f.password))
        ).status,
        403,
      );
    });

    await t.test(
      'updates only current user; trims name and normalizes +84 phone',
      async () => {
        const response = await profile(customer, {
          name: '  Tên hồ sơ mới  ',
          phone: '+84 ' + phone.slice(1),
        });
        assert.equal(response.body.session.user.name, 'Tên hồ sơ mới');
        assert.equal(response.body.phone, phone);
        assert.equal(response.body.session.user.email, f.users[0].email);
        assert.equal(response.body.session.user.role, 'CUSTOMER');
        assert.equal(
          (await profile(customer, { name: 'Tên hồ sơ mới' })).body.phone,
          phone,
        );
        assert.equal(
          (await secondSession.refresh()).body.user.name,
          'Tên hồ sơ mới',
        );
        assert.equal((await other.refresh()).body.user.name, f.users[1].hoTen);
        assert(!JSON.stringify(response.body).includes(f.users[0].matKhauHash));
      },
    );

    await t.test(
      'rejects invalid input and protected fields without writing changes',
      async () => {
        for (const body of [
          { name: ' ', phone },
          { name: 'Khách', phone: '123' },
          { name: 'Khách', phone: 123 },
          { name: 'Khách', phone, email: 'changed@example.invalid' },
          { name: 'Khách', phone, role: 'ADMIN' },
          { name: 'Khách', phone, maTaiKhoan: f.users[1].maTaiKhoan },
        ])
          await profile(customer, body, 400);
        const row = await f.prisma.taiKhoan.findUnique({
          where: { maTaiKhoan: f.users[0].maTaiKhoan },
        });
        assert.equal(row.hoTen, 'Tên hồ sơ mới');
        assert.equal(row.soDienThoai, phone);
      },
    );

    await t.test(
      'phone uniqueness, optional clearing and login using updated phone',
      async () => {
        await profile(other, { name: f.users[1].hoTen, phone: otherPhone });
        await profile(
          customer,
          { name: 'Tên hồ sơ mới', phone: otherPhone },
          409,
        );
        assert.equal(
          (await profile(customer, { name: 'Tên hồ sơ mới', phone: '' })).body
            .phone,
          null,
        );
        await profile(customer, { name: 'Tên hồ sơ mới', phone: null });
        await profile(customer, { name: 'Tên hồ sơ mới', phone });
        const login = await f.agent();
        await login.post('/auth/login', {
          method: 'phone',
          identifier: phone,
          password: f.password,
        });
      },
    );

    await t.test(
      'wrong current password, mismatched confirmation and unchanged password preserve session',
      async () => {
        for (const body of [
          change('incorrect-password'),
          change(f.password, newPassword, newPassword + 'x'),
          change(f.password, f.password),
        ])
          await customer.post('/auth/change-password', body, 400);
        await customer.post(
          '/auth/change-password',
          change(f.password, 'short'),
          400,
        );
        assert.equal(
          (await customer.refresh()).body.user.id,
          f.users[0].maTaiKhoan,
        );
      },
    );

    await t.test(
      'Google-only account must establish password through verified email',
      async () => {
        await f.prisma.taiKhoan.update({
          where: { maTaiKhoan: f.users[1].maTaiKhoan },
          data: { matKhauHash: null, googleId: f.tag + '-google' },
        });
        await other.post('/auth/change-password', change(f.password), 400);
        assert.equal((await other.refresh()).body.user.hasPassword, false);
        await profile(other, { name: 'Tên Google mới', phone: otherPhone });
      },
    );

    await t.test(
      'concurrent password changes succeed once and preserve only the renewed session',
      async () => {
        const responses = await Promise.all([
          customer.post('/auth/change-password', change(f.password), null),
          secondSession.post('/auth/change-password', change(f.password), null),
        ]);
        assert.equal(responses.filter((r) => r.status === 200).length, 1);
        assert(
          responses.every((r) => [200, 401, 409].includes(r.status)),
          JSON.stringify(responses.map((r) => r.body)),
        );
        assert.equal(
          responses.find((r) => r.status === 200).body.user.id,
          f.users[0].maTaiKhoan,
        );
        const sessions = await Promise.all([
          customer.refresh(),
          secondSession.refresh(),
        ]);
        for (let index = 0; index < responses.length; index++)
          assert.equal(
            sessions[index].body.user?.id ?? null,
            responses[index].status === 200 ? f.users[0].maTaiKhoan : null,
          );
        const fresh = await f.agent();
        await fresh.post(
          '/auth/login',
          {
            method: 'email',
            identifier: f.users[0].email,
            password: f.password,
          },
          401,
        );
        await fresh.post('/auth/login', {
          method: 'email',
          identifier: f.users[0].email,
          password: newPassword,
        });
        const row = await f.prisma.taiKhoan.findUnique({
          where: { maTaiKhoan: f.users[0].maTaiKhoan },
        });
        assert.equal(row.phienBanXacThuc, f.users[0].phienBanXacThuc + 1);
        assert.notEqual(row.matKhauHash, newPassword);
        assert.equal(row.googleId, null);
      },
    );
  } finally {
    await f.cleanup();
  }
});
