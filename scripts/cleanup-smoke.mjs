import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
if (process.env.NODE_ENV === 'production' || process.env.EMAIL_MODE !== 'development' || !['127.0.0.1', 'localhost'].includes(process.env.MYSQL_HOST)) {
  throw new Error('This cleanup is limited to a local development database.');
}

const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
}) });

try {
  const venues = await db.cumSan.findMany({ where: { tenCumSan: { startsWith: 'Smoke Venue ' } }, select: { maCumSan: true } });
  let expired = 0;
  for (const venue of venues) {
    const orders = await db.donDat.findMany({ where: { maCumSan: venue.maCumSan, trangThai: 'CHO_THANH_TOAN', maYeuCauTao: { startsWith: 'smoke-race-' } }, include: { chiTietDatSan: true } });
    for (const order of orders) {
      await db.$transaction(async (tx) => {
        for (const session of order.chiTietDatSan) {
          await tx.slotSan.updateMany({ where: { maChiTiet: session.maChiTiet, trangThai: 'DANG_GIU' }, data: { maChiTiet: null, hanGiuCho: null, trangThai: 'TRONG', phienBan: { increment: 1 } } });
          await tx.chiTietDatSan.update({ where: { maChiTiet: session.maChiTiet }, data: { trangThai: 'HET_HAN' } });
        }
        await tx.donDat.update({ where: { maDon: order.maDon }, data: { trangThai: 'HET_HAN' } });
      });
      expired++;
    }
    await db.cumSan.update({ where: { maCumSan: venue.maCumSan }, data: { congKhai: false } });
  }
  console.log(JSON.stringify({ hiddenSmokeVenues: venues.length, expiredSmokeRaceOrders: expired }));
} finally {
  await db.$disconnect();
}
