import { createHash } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import * as argon2 from "argon2";
import {
  CongThanhToan,
  LoaiDonDat,
  PhiaGuiHoTro,
  PrismaClient,
  TrangThaiChiTietDatSan,
  TrangThaiDonDat,
  TrangThaiThanhToan,
  TrangThaiXuLyThanhToan,
  VaiTro,
} from "../../NestJS/src/generated/prisma/client.js";

config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  quiet: true,
});

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name}.`);
  return value;
}

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: required("MYSQL_HOST"),
    port: Number(required("MYSQL_PORT")),
    user: required("MYSQL_USER"),
    password: required("MYSQL_PASSWORD"),
    database: required("MYSQL_DATABASE"),
    connectionLimit: 2,
  }),
});

const assetsDir = fileURLToPath(new URL("./seed-assets/", import.meta.url));
const uploadsDir = fileURLToPath(
  new URL("../../NestJS/uploads/", import.meta.url),
);

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");

// Tên cụm sân / sân rác từ các đợt kiểm thử (QA, test, smoke, sandbox...)
const TEST_NAME_PATTERN =
  /(?:^|[\s\-_[\](])(qa|test|testing|smoke|dummy|sandbox|playwright|debug|e2e)(?:$|[\s\-_[\])0-9])/i;

const venues = [
  // ================= MIỀN NAM =================
  // TP. Hồ Chí Minh
  {
    name: "AdSp Linh Trung",
    address: "Số 18 Đường Hoàng Diệu 2, P. Linh Trung, TP. Thủ Đức, TP. HCM",
    phone: "0901234001",
    count: 4,
    maintenanceCourt: null as number | null,
    base: 70000,
    lat: 10.8551,
    lng: 106.7689,
    asset: "venue-linhtrung.png",
    imageKey: "11111111-1111-4111-8111-000000000001.png",
    owners: ["owner@gmail.com"],
    staff: ["staff@gmail.com", "staff2@gmail.com", "staff3@gmail.com"],
  },
  {
    name: "AdSp Bình Thạnh",
    address: "Số 142 Điện Biên Phủ, P. 17, Q. Bình Thạnh, TP. HCM",
    phone: "0901234002",
    count: 5,
    maintenanceCourt: 5,
    base: 80000,
    lat: 10.8012,
    lng: 106.7105,
    asset: "venue-binhthanh.png",
    imageKey: "11111111-1111-4111-8111-000000000002.png",
    owners: ["owner@gmail.com", "owner2@gmail.com"],
    staff: ["staff@gmail.com", "staff4@gmail.com"],
  },
  {
    name: "Sân cầu lông UBND",
    address: "Số 125 Kha Vạn Cân, P. Linh Xuân, TP. Thủ Đức, TP. HCM",
    phone: "0901234011",
    count: 4,
    maintenanceCourt: null as number | null,
    base: 75000,
    lat: 10.8691,
    lng: 106.7654,
    asset: "venue-ubnd.png",
    imageKey: "11111111-1111-4111-8111-000000000011.png",
    owners: ["owner@gmail.com"],
    staff: ["staff@gmail.com"],
  },
  {
    name: "AdSp Saigon Center",
    address: "Số 45 Nguyễn Thị Minh Khai, P. Bến Nghé, Q. 1, TP. HCM",
    phone: "0901234003",
    count: 6,
    maintenanceCourt: null as number | null,
    base: 100000,
    lat: 10.7824,
    lng: 106.6987,
    asset: "venue-quan1.png",
    imageKey: "11111111-1111-4111-8111-000000000003.png",
    owners: ["owner@gmail.com"],
    staff: ["staff2@gmail.com", "staff5@gmail.com"],
  },
  {
    name: "AdSp Phú Mỹ Hưng",
    address: "Số 88 Nguyễn Lương Bằng, P. Tân Phú, Q. 7, TP. HCM",
    phone: "0901234004",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 90000,
    lat: 10.7294,
    lng: 106.7218,
    asset: "venue-quan7.png",
    imageKey: "11111111-1111-4111-8111-000000000004.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff3@gmail.com"],
  },
  {
    name: "AdSp Cộng Hòa Arena",
    address: "Số 216 Cộng Hòa, P. 12, Q. Tân Bình, TP. HCM",
    phone: "0901234005",
    count: 6,
    maintenanceCourt: 6,
    base: 85000,
    lat: 10.8018,
    lng: 106.6476,
    asset: "venue-tanbinh.png",
    imageKey: "11111111-1111-4111-8111-000000000005.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff4@gmail.com", "staff5@gmail.com"],
  },
  {
    name: "AdSp Quang Trung",
    address: "Số 305 Quang Trung, P. 10, Q. Gò Vấp, TP. HCM",
    phone: "0901234006",
    count: 4,
    maintenanceCourt: null as number | null,
    base: 75000,
    lat: 10.8315,
    lng: 106.6642,
    asset: "venue-govap.png",
    imageKey: "11111111-1111-4111-8111-000000000006.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff5@gmail.com"],
  },
  {
    name: "AdSp Kỳ Hòa Club",
    address: "Số 238 Đường 3 Tháng 2, P. 12, Q. 3, TP. HCM",
    phone: "0901234007",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 95000,
    lat: 10.7745,
    lng: 106.6789,
    asset: "venue-quan3.png",
    imageKey: "11111111-1111-4111-8111-000000000007.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff2@gmail.com", "staff3@gmail.com"],
  },
  {
    name: "AdSp Thành Thái",
    address: "Số 52 Thành Thái, P. 12, Q. 10, TP. HCM",
    phone: "0901234008",
    count: 6,
    maintenanceCourt: 6,
    base: 85000,
    lat: 10.7712,
    lng: 106.6641,
    asset: "venue-quan10.png",
    imageKey: "11111111-1111-4111-8111-000000000008.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff4@gmail.com"],
  },
  {
    name: "AdSp Phan Xích Long",
    address: "Số 118 Phan Xích Long, P. 2, Q. Phú Nhuận, TP. HCM",
    phone: "0901234009",
    count: 4,
    maintenanceCourt: null as number | null,
    base: 90000,
    lat: 10.7995,
    lng: 106.6889,
    asset: "venue-phunhuan.png",
    imageKey: "11111111-1111-4111-8111-000000000009.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff3@gmail.com"],
  },
  {
    name: "AdSp Thảo Điền VIP",
    address: "Số 64 Xuân Thủy, P. Thảo Điền, TP. Thủ Đức, TP. HCM",
    phone: "0901234010",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 110000,
    lat: 10.8038,
    lng: 106.7356,
    asset: "venue-thaodien.png",
    imageKey: "11111111-1111-4111-8111-000000000010.png",
    owners: ["owner@gmail.com"],
    staff: ["staff2@gmail.com"],
  },
  // Cần Thơ, Bình Dương, Đồng Nai
  {
    name: "AdSp Ninh Kiều Club",
    address: "Số 86 Đường 30 Tháng 4, P. Xuân Khánh, Q. Ninh Kiều, TP. Cần Thơ",
    phone: "0901234012",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 65000,
    lat: 10.0299,
    lng: 105.7745,
    asset: "venue-cantho.png",
    imageKey: "11111111-1111-4111-8111-000000000012.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff3@gmail.com"],
  },
  {
    name: "AdSp Thủ Dầu Một",
    address: "Số 245 Đại lộ Bình Dương, P. Phú Thọ, TP. Thủ Dầu Một, Tỉnh Bình Dương",
    phone: "0901234013",
    count: 6,
    maintenanceCourt: null as number | null,
    base: 70000,
    lat: 10.9756,
    lng: 106.6665,
    asset: "venue-binhduong.png",
    imageKey: "11111111-1111-4111-8111-000000000013.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff4@gmail.com"],
  },
  {
    name: "AdSp Biên Hòa Arena",
    address: "Số 112 Võ Thị Sáu, P. Thống Nhất, TP. Biên Hòa, Tỉnh Đồng Nai",
    phone: "0901234014",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 70000,
    lat: 10.9522,
    lng: 106.8277,
    asset: "venue-dongnai.png",
    imageKey: "11111111-1111-4111-8111-000000000014.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff5@gmail.com"],
  },

  // ================= MIỀN TRUNG =================
  // Đà Nẵng, Huế, Nha Trang (Khánh Hòa)
  {
    name: "AdSp Sông Hàn Arena",
    address: "Số 68 Bạch Đằng, P. Hải Châu 1, Q. Hải Châu, TP. Đà Nẵng",
    phone: "0901234015",
    count: 6,
    maintenanceCourt: null as number | null,
    base: 80000,
    lat: 16.0678,
    lng: 108.2238,
    asset: "venue-danang1.png",
    imageKey: "11111111-1111-4111-8111-000000000015.png",
    owners: ["owner@gmail.com"],
    staff: ["staff2@gmail.com", "staff4@gmail.com"],
  },
  {
    name: "AdSp Mỹ Khê Club",
    address: "Số 190 Võ Nguyên Giáp, P. Phước Mỹ, Q. Sơn Trà, TP. Đà Nẵng",
    phone: "0901234016",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 75000,
    lat: 16.0604,
    lng: 108.2452,
    asset: "venue-danang2.png",
    imageKey: "11111111-1111-4111-8111-000000000016.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff5@gmail.com"],
  },
  {
    name: "AdSp Tràng Tiền Huế",
    address: "Số 42 Lê Lợi, P. Phú Hội, TP. Huế",
    phone: "0901234017",
    count: 4,
    maintenanceCourt: null as number | null,
    base: 65000,
    lat: 16.4659,
    lng: 107.5905,
    asset: "venue-hue.png",
    imageKey: "11111111-1111-4111-8111-000000000017.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff3@gmail.com"],
  },
  {
    name: "AdSp Nha Trang Center",
    address: "Số 75 Trần Phú, P. Lộc Thọ, TP. Nha Trang, Tỉnh Khánh Hòa",
    phone: "0901234018",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 75000,
    lat: 12.2388,
    lng: 109.1967,
    asset: "venue-nhatrang.png",
    imageKey: "11111111-1111-4111-8111-000000000018.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff4@gmail.com"],
  },

  // ================= MIỀN BẮC =================
  // Hà Nội, Hải Phòng
  {
    name: "AdSp Cầu Giấy Arena",
    address: "Số 120 Xuân Thủy, P. Dịch Vọng Hậu, Q. Cầu Giấy, TP. Hà Nội",
    phone: "0901234019",
    count: 6,
    maintenanceCourt: null as number | null,
    base: 95000,
    lat: 21.0368,
    lng: 105.7826,
    asset: "venue-hanoi1.png",
    imageKey: "11111111-1111-4111-8111-000000000019.png",
    owners: ["owner@gmail.com"],
    staff: ["staff@gmail.com", "staff2@gmail.com"],
  },
  {
    name: "AdSp Hoàn Kiếm Club",
    address: "Số 34 Lý Thường Kiệt, P. Hàng Bài, Q. Hoàn Kiếm, TP. Hà Nội",
    phone: "0901234020",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 105000,
    lat: 21.0235,
    lng: 105.8512,
    asset: "venue-hanoi2.png",
    imageKey: "11111111-1111-4111-8111-000000000020.png",
    owners: ["owner2@gmail.com"],
    staff: ["staff3@gmail.com"],
  },
  {
    name: "AdSp Mỹ Đình Pro",
    address: "Số 18 Lê Đức Thọ, P. Mỹ Đình 2, Q. Nam Từ Liêm, TP. Hà Nội",
    phone: "0901234021",
    count: 8,
    maintenanceCourt: 8,
    base: 90000,
    lat: 21.0285,
    lng: 105.7689,
    asset: "venue-hanoi3.png",
    imageKey: "11111111-1111-4111-8111-000000000021.png",
    owners: ["owner@gmail.com", "owner3@gmail.com"],
    staff: ["staff4@gmail.com", "staff5@gmail.com"],
  },
  {
    name: "AdSp Lạch Tray Club",
    address: "Số 88 Lạch Tray, P. Lạch Tray, Q. Ngô Quyền, TP. Hải Phòng",
    phone: "0901234022",
    count: 5,
    maintenanceCourt: null as number | null,
    base: 75000,
    lat: 20.8512,
    lng: 106.6881,
    asset: "venue-haiphong.png",
    imageKey: "11111111-1111-4111-8111-000000000022.png",
    owners: ["owner3@gmail.com"],
    staff: ["staff5@gmail.com"],
  },
];

const time = (hour: number) => new Date(Date.UTC(1970, 0, 1, hour));

// Demo credentials loaded from environment variables (never hardcoded in source).
// Normal website registration still requires email OTP.
function requiredSeedPassword(name: string) {
  const value = required(name).trim();
  if (value.length < 8) {
    throw new Error(`Biến môi trường ${name} phải có tối thiểu 8 ký tự.`);
  }
  return value;
}

const seedAdminPassword = requiredSeedPassword("SEED_ADMIN_PASSWORD");
const seedDemoPassword = requiredSeedPassword("SEED_DEMO_PASSWORD");
const syncSeedPasswords = process.env.SEED_SYNC_PASSWORDS === "true";

const demoAccounts = [
  { email: "admin@gmail.com", name: "Quản trị viên hệ thống", phone: "0909000001", role: VaiTro.ADMIN },
  { email: "owner@gmail.com", name: "Nguyễn Minh Quân", phone: "0909000002", role: VaiTro.OWNER },
  { email: "owner2@gmail.com", name: "Trần Minh Khoa", phone: "0909000012", role: VaiTro.OWNER },
  { email: "owner3@gmail.com", name: "Lê Thu Thảo", phone: "0909000013", role: VaiTro.OWNER },
  { email: "staff@gmail.com", name: "Lê Minh Tuấn", phone: "0909000003", role: VaiTro.STAFF },
  { email: "staff2@gmail.com", name: "Nguyễn Hoàng Nam", phone: "0909000021", role: VaiTro.STAFF },
  { email: "staff3@gmail.com", name: "Phạm Khánh Linh", phone: "0909000022", role: VaiTro.STAFF },
  { email: "staff4@gmail.com", name: "Võ Quốc Bảo", phone: "0909000023", role: VaiTro.STAFF },
  { email: "staff5@gmail.com", name: "Đặng Thúy An", phone: "0909000024", role: VaiTro.STAFF },
  { email: "customer@gmail.com", name: "Trần Gia Bảo", phone: "0909000004", role: VaiTro.CUSTOMER },
  { email: "customer2@gmail.com", name: "Bùi Gia Huy", phone: "0909000031", role: VaiTro.CUSTOMER },
  { email: "customer3@gmail.com", name: "Ngô Thanh Trúc", phone: "0909000032", role: VaiTro.CUSTOMER },
  { email: "customer4@gmail.com", name: "Đỗ Đức Anh", phone: "0909000033", role: VaiTro.CUSTOMER },
];

type SampleOrderSeed = {
  key: string;
  venueName: string;
  courtIndex: number; // 0-based
  customerEmail: string;
  daysAgo: number;
  startHour: number;
  durationHours: number;
  rate: number;
  kind: LoaiDonDat;
  status: TrangThaiDonDat;
  paid: boolean;
  needsReview?: boolean;
};

const sampleOrders: SampleOrderSeed[] = [
  // TP. HCM - AdSp Linh Trung (7 orders)
  { key: "seed-order-01", venueName: "AdSp Linh Trung", courtIndex: 0, customerEmail: "customer@gmail.com", daysAgo: 5, startHour: 18, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-02", venueName: "AdSp Linh Trung", courtIndex: 1, customerEmail: "customer2@gmail.com", daysAgo: 4, startHour: 19, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-03", venueName: "AdSp Linh Trung", courtIndex: 2, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 8, durationHours: 2, rate: 70000, kind: LoaiDonDat.RECURRING, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-04", venueName: "AdSp Linh Trung", courtIndex: 0, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 17, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CANCELLED, paid: true, needsReview: true },
  { key: "seed-order-05", venueName: "AdSp Linh Trung", courtIndex: 3, customerEmail: "customer2@gmail.com", daysAgo: 1, startHour: 20, durationHours: 1, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.EXPIRED, paid: false },
  { key: "seed-order-06", venueName: "AdSp Linh Trung", courtIndex: 1, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 18, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-07", venueName: "AdSp Linh Trung", courtIndex: 2, customerEmail: "customer3@gmail.com", daysAgo: 0, startHour: 19, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // TP. HCM - AdSp Bình Thạnh (5 orders)
  { key: "seed-order-08", venueName: "AdSp Bình Thạnh", courtIndex: 0, customerEmail: "customer2@gmail.com", daysAgo: 4, startHour: 17, durationHours: 2, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-09", venueName: "AdSp Bình Thạnh", courtIndex: 1, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 19, durationHours: 2, rate: 110000, kind: LoaiDonDat.RECURRING, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-10", venueName: "AdSp Bình Thạnh", courtIndex: 2, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 9, durationHours: 2, rate: 80000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-11", venueName: "AdSp Bình Thạnh", courtIndex: 3, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 20, durationHours: 1, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CANCELLED, paid: false },
  { key: "seed-order-12", venueName: "AdSp Bình Thạnh", courtIndex: 0, customerEmail: "customer2@gmail.com", daysAgo: 0, startHour: 18, durationHours: 2, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // TP. HCM - AdSp Saigon Center (4 orders)
  { key: "seed-order-13", venueName: "AdSp Saigon Center", courtIndex: 0, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 18, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-14", venueName: "AdSp Saigon Center", courtIndex: 1, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 19, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-15", venueName: "AdSp Saigon Center", courtIndex: 2, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 10, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-16", venueName: "AdSp Saigon Center", courtIndex: 3, customerEmail: "customer2@gmail.com", daysAgo: 0, startHour: 20, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // TP. HCM - AdSp Phú Mỹ Hưng (2 orders)
  { key: "seed-order-17", venueName: "AdSp Phú Mỹ Hưng", courtIndex: 0, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 18, durationHours: 2, rate: 120000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-18", venueName: "AdSp Phú Mỹ Hưng", courtIndex: 1, customerEmail: "customer3@gmail.com", daysAgo: 0, startHour: 17, durationHours: 2, rate: 120000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // Miền Bắc - Hà Nội
  { key: "seed-order-19", venueName: "AdSp Cầu Giấy Arena", courtIndex: 0, customerEmail: "customer@gmail.com", daysAgo: 2, startHour: 18, durationHours: 2, rate: 125000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-20", venueName: "AdSp Mỹ Đình Pro", courtIndex: 1, customerEmail: "customer2@gmail.com", daysAgo: 1, startHour: 19, durationHours: 2, rate: 120000, kind: LoaiDonDat.RECURRING, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // Miền Trung - Đà Nẵng
  { key: "seed-order-21", venueName: "AdSp Sông Hàn Arena", courtIndex: 0, customerEmail: "customer3@gmail.com", daysAgo: 2, startHour: 17, durationHours: 2, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-22", venueName: "AdSp Mỹ Khê Club", courtIndex: 2, customerEmail: "customer4@gmail.com", daysAgo: 0, startHour: 18, durationHours: 2, rate: 105000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // Miền Tây - Cần Thơ
  { key: "seed-order-23", venueName: "AdSp Ninh Kiều Club", courtIndex: 0, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 18, durationHours: 2, rate: 95000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
];

function vnSlotDate(daysAgo: number, hour: number): Date {
  const vnToday = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const base = new Date(`${vnToday}T00:00:00+07:00`);
  base.setTime(base.getTime() - daysAgo * 86400000 + hour * 3600000);
  return base;
}

async function copySeedImages() {
  await mkdir(uploadsDir, { recursive: true });
  for (const data of venues) {
    await copyFile(
      `${assetsDir}${data.asset}`,
      `${uploadsDir}${data.imageKey}`,
    );
  }
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function deleteOrdersByIds(tx: TxClient, orderIds: number[]) {
  if (!orderIds.length) return;
  await tx.tinNhan.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.thanhToan.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.yeuCauHuy.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.lichSuDoiDatSan.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.lichDatCoDinh.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.chiTietDatSan.deleteMany({ where: { maDon: { in: orderIds } } });
  await tx.donDat.deleteMany({ where: { maDon: { in: orderIds } } });
}

async function cleanupTestData(tx: TxClient) {
  const seedVenueNames = new Set(venues.map((v) => v.name));
  const allVenues = await tx.cumSan.findMany({
    select: { maCumSan: true, tenCumSan: true },
  });
  const junkVenues = allVenues.filter(
    (v) => !seedVenueNames.has(v.tenCumSan) && TEST_NAME_PATTERN.test(v.tenCumSan),
  );

  for (const junk of junkVenues) {
    const courts = await tx.san.findMany({
      where: { maCumSan: junk.maCumSan },
      select: { maSan: true },
    });
    const courtIds = courts.map((c) => c.maSan);
    if (courtIds.length) {
      const details = await tx.chiTietDatSan.findMany({
        where: { maSan: { in: courtIds } },
        select: { maDon: true },
      });
      const orderIds = [...new Set(details.map((d) => d.maDon))];
      await deleteOrdersByIds(tx, orderIds);
      await tx.bangGia.deleteMany({ where: { maSan: { in: courtIds } } });
      await tx.san.deleteMany({ where: { maSan: { in: courtIds } } });
    }
    const chats = await tx.hoiThoai.findMany({
      where: { maCumSan: junk.maCumSan },
      select: { maHoiThoai: true },
    });
    if (chats.length) {
      const chatIds = chats.map((c) => c.maHoiThoai);
      await tx.tinNhan.deleteMany({ where: { maHoiThoai: { in: chatIds } } });
      await tx.hoiThoai.deleteMany({ where: { maHoiThoai: { in: chatIds } } });
    }
    await tx.taiKhoanCumSan.deleteMany({ where: { maCumSan: junk.maCumSan } });
    const apps = await tx.hoSoChuSan.findMany({
      where: { maCumSan: junk.maCumSan },
      select: { maHoSo: true },
    });
    const appIds = apps.map((a) => a.maHoSo);
    await tx.anhCumSan.deleteMany({
      where: {
        OR: [
          { maCumSan: junk.maCumSan },
          ...(appIds.length ? [{ maHoSo: { in: appIds } }] : []),
        ],
      },
    });
    if (appIds.length) {
      await tx.hoSoChuSan.deleteMany({ where: { maHoSo: { in: appIds } } });
    }
    await tx.cumSan.delete({ where: { maCumSan: junk.maCumSan } });
  }

  // Xóa các hồ sơ đăng ký chủ sân rác có tên chứa QA / test
  const allApps = await tx.hoSoChuSan.findMany({
    where: { maCumSan: null },
    select: { maHoSo: true, tenCumSan: true },
  });
  const junkAppIds = allApps
    .filter((a) => TEST_NAME_PATTERN.test(a.tenCumSan))
    .map((a) => a.maHoSo);
  if (junkAppIds.length) {
    await tx.anhCumSan.deleteMany({ where: { maHoSo: { in: junkAppIds } } });
    await tx.hoSoChuSan.deleteMany({ where: { maHoSo: { in: junkAppIds } } });
  }

  // Xóa các sân con rác (ví dụ "Sân QA", "San Test") bên trong cụm sân chuẩn
  const allCourts = await tx.san.findMany({
    select: { maSan: true, tenSan: true },
  });
  const junkCourtIds = allCourts
    .filter((c) => TEST_NAME_PATTERN.test(c.tenSan))
    .map((c) => c.maSan);
  if (junkCourtIds.length) {
    const details = await tx.chiTietDatSan.findMany({
      where: { maSan: { in: junkCourtIds } },
      select: { maDon: true },
    });
    const orderIds = [...new Set(details.map((d) => d.maDon))];
    await deleteOrdersByIds(tx, orderIds);
    await tx.bangGia.deleteMany({ where: { maSan: { in: junkCourtIds } } });
    await tx.san.deleteMany({ where: { maSan: { in: junkCourtIds } } });
  }

  return {
    removedVenues: junkVenues.length,
    removedCourts: junkCourtIds.length,
    removedApps: junkAppIds.length,
  };
}

async function seed() {
  await copySeedImages();

  const accounts = await Promise.all(
    demoAccounts.map(async (account) => {
      const rawPassword =
        account.role === VaiTro.ADMIN ? seedAdminPassword : seedDemoPassword;
      return {
        ...account,
        passwordHash: await argon2.hash(rawPassword, {
          type: argon2.argon2id,
          memoryCost: 19456,
          timeCost: 2,
          parallelism: 1,
        }),
      };
    }),
  );

  let createdAccounts = 0;
  let totalCourts = 0;
  let createdOrders = 0;
  let cleanedImages = 0;
  let cleanupStats = { removedVenues: 0, removedCourts: 0, removedApps: 0 };

  await prisma.$transaction(
    async (tx) => {
      cleanupStats = await cleanupTestData(tx);

      for (const account of accounts) {
        const result = await tx.taiKhoan.createMany({
          data: [
            {
              email: account.email,
              hoTen: account.name,
              soDienThoai: account.phone,
              vaiTro: account.role,
              matKhauHash: account.passwordHash,
              ngayXacThucEmail: new Date(),
            },
          ],
          skipDuplicates: true,
        });
        createdAccounts += result.count;

        if (syncSeedPasswords && result.count === 0) {
          await tx.taiKhoan.update({
            where: { email: account.email },
            data: { matKhauHash: account.passwordHash },
          });
        }
      }

      const userRows = await tx.taiKhoan.findMany({
        where: { email: { in: demoAccounts.map((a) => a.email) } },
      });
      const userByEmail = new Map(userRows.map((u) => [u.email, u]));
      const uploaderId =
        userByEmail.get("owner@gmail.com")?.maTaiKhoan ??
        (await tx.taiKhoan.findFirstOrThrow()).maTaiKhoan;

      const venueMap = new Map<string, { id: number; courtIds: number[] }>();

      for (const data of venues) {
        let venue = await tx.cumSan.findFirst({
          where: { tenCumSan: data.name },
        });
        if (!venue) {
          venue = await tx.cumSan.create({
            data: {
              tenCumSan: data.name,
              diaChi: data.address,
              soDienThoaiLienHe: data.phone,
              kinhDo: data.lng,
              viDo: data.lat,
              congKhai: true,
            },
          });
        } else {
          venue = await tx.cumSan.update({
            where: { maCumSan: venue.maCumSan },
            data: {
              diaChi: data.address,
              soDienThoaiLienHe: data.phone,
              kinhDo: data.lng,
              viDo: data.lat,
              congKhai: true,
            },
          });
        }

        // Gỡ / xóa toàn bộ ảnh cũ không phải ảnh banner sân mặc định chuẩn (ví dụ ảnh test ở AdSp Bình Thạnh, Sân cầu lông UBND)
        const detached = await tx.anhCumSan.updateMany({
          where: {
            maCumSan: venue.maCumSan,
            tenTep: { not: data.imageKey },
            maHoSo: { not: null },
          },
          data: { maCumSan: null },
        });
        const deleted = await tx.anhCumSan.deleteMany({
          where: {
            maCumSan: venue.maCumSan,
            tenTep: { not: data.imageKey },
            maHoSo: null,
          },
        });
        cleanedImages += detached.count + deleted.count;

        // Gắn đúng ảnh banner sân cầu lông mặc định kèm tên sân
        const existingImage = await tx.anhCumSan.findUnique({
          where: { tenTep: data.imageKey },
        });
        if (!existingImage) {
          await tx.anhCumSan.create({
            data: {
              maNguoiTai: uploaderId,
              tenTep: data.imageKey,
              duongDan: `/api/media/images/${data.imageKey}`,
              maCumSan: venue.maCumSan,
            },
          });
        } else if (existingImage.maCumSan !== venue.maCumSan) {
          await tx.anhCumSan.update({
            where: { maAnh: existingImage.maAnh },
            data: { maCumSan: venue.maCumSan },
          });
        }

        // Assign owners & staff
        const assignedEmails = [...data.owners, ...data.staff];
        const assignmentRows = assignedEmails
          .map((email) => userByEmail.get(email))
          .filter((u): u is NonNullable<typeof u> => Boolean(u))
          .map((u) => ({
            maTaiKhoan: u.maTaiKhoan,
            maCumSan: venue.maCumSan,
          }));
        if (assignmentRows.length) {
          await tx.taiKhoanCumSan.createMany({
            data: assignmentRows,
            skipDuplicates: true,
          });
        }

        // Courts + pricing tiers
        const courtIds: number[] = [];
        for (let number = 1; number <= data.count; number++) {
          totalCourts++;
          const name = `Sân ${String(number).padStart(2, "0")}`;
          const court =
            (await tx.san.findFirst({
              where: { maCumSan: venue.maCumSan, tenSan: name },
            })) ??
            (await tx.san.create({
              data: {
                maCumSan: venue.maCumSan,
                tenSan: name,
                trangThai:
                  data.maintenanceCourt === number ? "MAINTENANCE" : "ACTIVE",
              },
            }));
          courtIds.push(court.maSan);

          const existingPrices = await tx.bangGia.count({
            where: { maSan: court.maSan },
          });
          if (existingPrices === 0) {
            const rows = [];
            for (let day = 0; day < 7; day++) {
              const weekend = day === 0 || day === 6 ? 20000 : 0;
              for (const [from, to, extra] of [
                [6, 16, 0],
                [16, 21, 30000],
                [21, 23, 10000],
              ]) {
                rows.push({
                  maSan: court.maSan,
                  thuTrongTuan: day,
                  ngayCuThe: null,
                  gioBatDau: time(from),
                  gioKetThuc: time(to),
                  donGiaGio: data.base + weekend + extra,
                });
              }
            }
            await tx.bangGia.createMany({ data: rows });
          }
        }
        venueMap.set(data.name, { id: venue.maCumSan, courtIds });
      }

      // Seed realistic sample bookings & payments for reports / history
      for (const sample of sampleOrders) {
        const keyHash = sha256(sample.key);
        const existing = await tx.donDat.findUnique({
          where: { khoaYeuCauHash: keyHash },
        });
        if (existing) continue;

        const targetVenue = venueMap.get(sample.venueName);
        const customer = userByEmail.get(sample.customerEmail);
        const courtId = targetVenue?.courtIds[sample.courtIndex];
        if (!targetVenue || !customer || !courtId) continue;

        const createdAt = vnSlotDate(
          sample.daysAgo,
          Math.max(7, sample.startHour - 2),
        );
        const slotStart = vnSlotDate(sample.daysAgo, sample.startHour);
        const slotEnd = vnSlotDate(
          sample.daysAgo,
          sample.startHour + sample.durationHours,
        );
        const discount = sample.kind === LoaiDonDat.RECURRING ? 0.1 : 0;
        const total = Math.round(
          sample.rate * sample.durationHours * (1 - discount),
        );
        const holdUntil = new Date(createdAt.getTime() + 10 * 60000);

        const order = await tx.donDat.create({
          data: {
            maTaiKhoan: customer.maTaiKhoan,
            loaiDon: sample.kind,
            tenLienHe: customer.hoTen,
            soDienThoaiLienHe: customer.soDienThoai ?? "0909000004",
            emailLienHe: customer.email,
            trangThai: sample.status,
            tongTien: total,
            hanGiuCho: holdUntil,
            ngayTao: createdAt,
            khoaYeuCauHash: keyHash,
            noiDungYeuCauHash: sha256(`${sample.key}:payload`),
            chiTietDatSan: {
              create: [
                {
                  maSan: courtId,
                  batDau: slotStart,
                  ketThuc: slotEnd,
                  donGiaGio: sample.rate,
                  tyLeGiam: discount,
                  thanhTien: total,
                  trangThai:
                    sample.status === TrangThaiDonDat.CANCELLED
                      ? TrangThaiChiTietDatSan.CANCELLED
                      : TrangThaiChiTietDatSan.ACTIVE,
                },
              ],
            },
          },
        });
        createdOrders++;

        if (sample.paid) {
          const paidAt = new Date(createdAt.getTime() + 3 * 60000);
          const txnRef = `ASB${sha256(`${sample.key}:vnpay`).slice(0, 32)}`;
          await tx.thanhToan.create({
            data: {
              maDon: order.maDon,
              maYeuCau: txnRef,
              khoaYeuCauHash: sha256(`${sample.key}:payment`),
              congThanhToan: CongThanhToan.VNPAY,
              maGiaoDichCong: `14${String(1000000 + order.maDon)}`,
              soTien: total,
              trangThai: TrangThaiThanhToan.SUCCEEDED,
              trangThaiXuLy: sample.needsReview
                ? TrangThaiXuLyThanhToan.NEEDS_REVIEW
                : TrangThaiXuLyThanhToan.APPLIED,
              maPhanHoiCong: "00",
              trangThaiGiaoDichCong: "00",
              thoiDiem: paidAt,
              ngayNhanKetQua: paidAt,
              hanThanhToan: holdUntil,
              ngayTao: createdAt,
              lyDoCanKiemTra: sample.needsReview
                ? "Đơn đã hủy sau khi thanh toán, cần đối chiếu hoàn tiền."
                : null,
            },
          });
        }
      }

      // Seed sample support conversations across regions
      const sampleChats = [
        {
          venueName: "AdSp Linh Trung",
          customerEmail: "customer@gmail.com",
          msgKey: "22222222-2222-4222-8222-000000000001",
          text: "Chào sân ạ, tối nay khung 18h-20h còn sân trống và có cho thuê vợt không ạ?",
        },
        {
          venueName: "AdSp Bình Thạnh",
          customerEmail: "customer2@gmail.com",
          msgKey: "22222222-2222-4222-8222-000000000002",
          text: "Sân mình có chỗ gửi xe ô tô không ạ? Nhóm mình định đặt cố định thứ 3-5-7.",
        },
        {
          venueName: "AdSp Saigon Center",
          customerEmail: "customer3@gmail.com",
          msgKey: "22222222-2222-4222-8222-000000000003",
          text: "Cho em hỏi sân có bán ống cầu Yonex AS-30 tại quầy không ạ?",
        },
        {
          venueName: "AdSp Cầu Giấy Arena",
          customerEmail: "customer4@gmail.com",
          msgKey: "22222222-2222-4222-8222-000000000004",
          text: "Sân Cầu Giấy có chỗ giữ xe máy miễn phí và nước uống tại quầy không ạ?",
        },
        {
          venueName: "AdSp Sông Hàn Arena",
          customerEmail: "customer@gmail.com",
          msgKey: "22222222-2222-4222-8222-000000000005",
          text: "Cuối tuần này nhóm mình 6 người muốn đặt 2 sân liền nhau từ 17h đến 19h ạ.",
        },
      ];
      for (const item of sampleChats) {
        const targetVenue = venueMap.get(item.venueName);
        const customer = userByEmail.get(item.customerEmail);
        if (!targetVenue || !customer) continue;
        const existingChat = await tx.hoiThoai.findUnique({
          where: {
            maCumSan_maKhachHang: {
              maCumSan: targetVenue.id,
              maKhachHang: customer.maTaiKhoan,
            },
          },
        });
        if (!existingChat) {
          const chat = await tx.hoiThoai.create({
            data: {
              maCumSan: targetVenue.id,
              maKhachHang: customer.maTaiKhoan,
              tenKhach: customer.hoTen,
            },
          });
          await tx.tinNhan.create({
            data: {
              maHoiThoai: chat.maHoiThoai,
              maNguoiGui: customer.maTaiKhoan,
              phiaGui: PhiaGuiHoTro.CUSTOMER,
              tenNguoiGui: customer.hoTen,
              khoaYeuCau: item.msgKey,
              noiDung: item.text,
            },
          });
        }
      }
    },
    { timeout: 60000 },
  );

  console.info(
    `Đã nạp dữ liệu mẫu: ${venues.length} cụm sân trên 9 tỉnh/thành (Bắc - Trung - Nam), ${totalCourts} sân, ${venues.length} ảnh bìa chuẩn và bảng giá đầy đủ.`,
  );
  console.info(
    `Đã dọn dẹp: ${cleanedImages} ảnh cũ, ${cleanupStats.removedVenues} cụm sân QA/test, ${cleanupStats.removedCourts} sân con QA/test, ${cleanupStats.removedApps} hồ sơ rác.`,
  );
  console.info(
    `Đã tạo ${createdAccounts} tài khoản mẫu mới, ${createdOrders} đơn đặt mẫu mới (dữ liệu thật đã tồn tại được giữ nguyên).`,
  );
}

seed()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Không thể nạp dữ liệu mẫu.",
    );
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
