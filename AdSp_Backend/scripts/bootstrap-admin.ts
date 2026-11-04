import { config } from 'dotenv';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { hash } from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../src/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const required = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`Thiếu biến môi trường ${key}`);
  return value;
};

async function main() {
  const phone = required('ADMIN_PHONE');
  const password = required('ADMIN_PASSWORD');
  const name = required('ADMIN_NAME');
  if (!/^0\d{9,10}$/.test(phone) || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('ADMIN_PHONE hoặc ADMIN_PASSWORD không hợp lệ');
  }
  const db = new PrismaClient({ adapter: new PrismaMariaDb({
    host: required('MYSQL_HOST'), port: Number(required('MYSQL_PORT')),
    user: required('MYSQL_USER'), password: required('MYSQL_PASSWORD'),
    database: required('MYSQL_DATABASE'),
  }) });
  try {
    const existing = await db.taiKhoan.findUnique({ where: { soDienThoai: phone } });
    if (existing) {
      if (existing.vaiTro !== 'ADMIN') throw new Error('Số điện thoại đã thuộc tài khoản khác; không tự nâng quyền');
      process.stdout.write('Admin đã tồn tại.\n');
      return;
    }
    const admins = await db.taiKhoan.count({ where: { vaiTro: 'ADMIN' } });
    if (admins > 0) throw new Error('Đã có Admin; lệnh khởi tạo không tạo thêm tài khoản đặc quyền');
    await db.taiKhoan.create({ data: { hoTen: name, soDienThoai: phone, matKhauHash: await hash(password, 12), vaiTro: 'ADMIN' } });
    process.stdout.write('Đã tạo Admin ban đầu.\n');
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
