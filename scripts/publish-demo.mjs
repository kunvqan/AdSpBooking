import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
if (process.env.NODE_ENV === 'production' || process.env.EMAIL_MODE !== 'development' || !['127.0.0.1', 'localhost'].includes(process.env.MYSQL_HOST)) {
  throw new Error('Demo data is limited to a local development database.');
}
const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
}) });

try {
  const existing = await db.cumSan.findFirst({ where: { tenCumSan: 'Cơ sở minh họa AdSpBooking' } });
  if (existing) {
    console.log(JSON.stringify({ demoVenueId: existing.maCumSan, alreadyExists: true }));
  } else {
    const source = await db.cumSan.findFirst({ where: { tenCumSan: { startsWith: 'Smoke Venue ' }, congKhai: false, danhSachSan: { some: { trangThai: 'HOAT_DONG' } }, gioHoatDong: { some: {} }, chinhSachHuy: { some: {} } }, orderBy: { maCumSan: 'desc' } });
    if (!source) throw new Error('Run scripts/smoke-customer.ps1 once before publishing a demo venue.');
    const updated = await db.cumSan.update({ where: { maCumSan: source.maCumSan }, data: { tenCumSan: 'Cơ sở minh họa AdSpBooking', diaChi: 'Địa chỉ minh họa, TP. Hồ Chí Minh', moTa: 'Dữ liệu thử trên máy phát triển: xem lịch 30 phút, báo giá và thử giữ chỗ.', congKhai: true } });
    console.log(JSON.stringify({ demoVenueId: updated.maCumSan, alreadyExists: false }));
  }
} finally {
  await db.$disconnect();
}
