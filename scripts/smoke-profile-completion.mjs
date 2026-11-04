import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
if (process.env.NODE_ENV === 'production' || !['127.0.0.1', 'localhost'].includes(process.env.MYSQL_HOST)) {
  throw new Error('This smoke test is limited to a local development database.');
}
const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
}) });
const base = 'http://localhost:3000/api';
const suffix = randomBytes(8).toString('hex');
const password = `Smoke!${suffix}`;

async function call(path, body, token) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: response.status, result: await response.json() };
}

async function read(path, token) {
  const response = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${token}` } });
  return { status: response.status, result: await response.json() };
}

const createdIds = [];
try {
  const account = await db.taiKhoan.create({ data: { hoTen: 'Khách Google thử nghiệm', email: `google-smoke-${suffix}@example.test`, emailXacMinhLuc: new Date(), googleSub: `smoke-${suffix}`, matKhauHash: await hash(password, 12), vaiTro: 'CUSTOMER' } });
  createdIds.push(account.maTaiKhoan);
  const login = await call('/auth/login', { dinhDanh: account.email, matKhau: password });
  if (login.status !== 201 || login.result.user.profileComplete) throw new Error('Expected an incomplete signed-in account');
  const denied = await read('/managed/venues', login.result.accessToken);
  if (denied.status !== 403) throw new Error('Incomplete profile was allowed into operations');
  const province = (await read('/locations/provinces', login.result.accessToken)).result[0];
  const ward = (await read(`/locations/provinces/${province.code}/wards`, login.result.accessToken)).result[0];
  let phone;
  do { phone = `09${Math.floor(10000000 + Math.random() * 90000000)}`; } while (await db.taiKhoan.findUnique({ where: { soDienThoai: phone } }));
  const wrong = await fetch(`${base}/auth/profile`, { method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${login.result.accessToken}` }, body: JSON.stringify({ hoTen: account.hoTen, soDienThoai: phone, ngaySinh: '2000-02-29', maTinh: province.code, maXa: 'invalid', diaChiChiTiet: '12 Nguyễn Huệ' }) });
  if (wrong.status !== 400) throw new Error('Wrong province/ward pair was accepted');
  const completed = await fetch(`${base}/auth/profile`, { method: 'PATCH', headers: { 'content-type': 'application/json', authorization: `Bearer ${login.result.accessToken}` }, body: JSON.stringify({ hoTen: account.hoTen, soDienThoai: phone, ngaySinh: '2000-02-29', maTinh: province.code, maXa: ward.code, diaChiChiTiet: '12 Nguyễn Huệ' }) });
  const result = await completed.json();
  if (completed.status !== 200 || !result.profileComplete) throw new Error('Profile completion failed');
  const allowed = await read('/managed/venues', login.result.accessToken);
  if (allowed.status !== 200) throw new Error('Complete account was denied operations');
  const saved = await db.taiKhoan.findUniqueOrThrow({ where: { maTaiKhoan: account.maTaiKhoan } });
  if (saved.maTinh !== province.code || saved.maXa !== ward.code || saved.ngaySinh?.toISOString().slice(0, 10) !== '2000-02-29') throw new Error('Profile was not saved in MySQL');
  let adminPhone;
  do { adminPhone = `08${Math.floor(10000000 + Math.random() * 90000000)}`; } while (await db.taiKhoan.findUnique({ where: { soDienThoai: adminPhone } }));
  const admin = await db.taiKhoan.create({ data: { hoTen: 'Admin thử hồ sơ', soDienThoai: adminPhone, matKhauHash: await hash(password, 12), vaiTro: 'ADMIN' } });
  createdIds.push(admin.maTaiKhoan);
  const adminLogin = await call('/auth/login', { dinhDanh: adminPhone, matKhau: password });
  if (adminLogin.status !== 201 || adminLogin.result.user.profileComplete) throw new Error('Admin without email was not marked incomplete');
  if ((await read('/admin/venue-applications', adminLogin.result.accessToken)).status !== 403) throw new Error('Incomplete Admin reached dashboard API');
  if ((await read('/auth/me', adminLogin.result.accessToken)).status !== 200) throw new Error('Incomplete Admin could not open own profile');
  console.log(JSON.stringify({ result: 'PASS', checks: 'incomplete customer and Admin blocked, invalid address rejected, complete customer profile saved in MySQL' }));
} finally {
  for (const accountId of createdIds.reverse()) {
    await db.phienDangNhap.deleteMany({ where: { maTaiKhoan: accountId } });
    await db.taiKhoan.delete({ where: { maTaiKhoan: accountId } });
  }
  await db.$disconnect();
}
