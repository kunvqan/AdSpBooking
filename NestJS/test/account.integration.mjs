import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { bookingFixture } from './booking-fixture.mjs';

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
