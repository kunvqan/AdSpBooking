import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST, port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER, password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
}) });
const models = [
  'taiKhoan', 'cumSan', 'yeuCauDangKyCumSan', 'taiKhoanCumSan', 'san', 'bangGia',
  'donDat', 'chiTietDatSan', 'thanhToan', 'tinNhan', 'phienDangNhap', 'quyenCumSan',
  'gioHoatDong', 'tienIch', 'cumSanTienIch', 'baoTriSan', 'quyTacPhuThu',
  'chinhSachHuy', 'dichVu', 'dichVuDonDat', 'giaBlockBuoi', 'slotSan', 'veBuoi',
  'checkIn', 'yeuCauHuy', 'hoSoDoiSoat', 'phanBoThanhToan', 'hoanTien',
  'suKienThanhToan', 'outbox', 'thongBao', 'nhatKyHeThong', 'yeuCauIdempotent',
];

try {
  const counts = Object.fromEntries(await Promise.all(models.map(async (name) => [name, await db[name].count()])));
  const [profileMissing, unverifiedEmail, ordersWithoutVenue, crossVenue, checks] = await Promise.all([
    db.taiKhoan.count({ where: { OR: [
      { ngaySinh: null }, { maTinh: null }, { maXa: null }, { diaChiChiTiet: null },
      { soDienThoai: null }, { email: null }, { emailXacMinhLuc: null },
    ] } }),
    db.taiKhoan.count({ where: { emailXacMinhLuc: null } }),
    db.donDat.count({ where: { maCumSan: null, canRaSoatDuLieuCu: false } }),
    db.$queryRaw`SELECT COUNT(*) AS n FROM chi_tiet_dat_san b JOIN don_dat d ON b.maDon=d.maDon JOIN san s ON b.maSan=s.maSan WHERE d.maCumSan IS NOT NULL AND d.maCumSan <> s.maCumSan`,
    db.$queryRaw`SELECT COUNT(*) AS n FROM information_schema.table_constraints WHERE table_schema = DATABASE() AND constraint_type = 'CHECK'`,
  ]);
  console.log(JSON.stringify({ modelTables: models.length, counts, profileMissing, unverifiedEmail, ordersWithoutVenue, crossVenue: Number(crossVenue[0].n), checkConstraints: Number(checks[0].n) }));
} finally {
  await db.$disconnect();
}
