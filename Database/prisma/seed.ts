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

const venues = [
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
    staff: [],
  },
];

const time = (hour: number) => new Date(Date.UTC(1970, 0, 1, hour));

// Demo credentials. Normal website registration still requires email OTP.
const demoPassword = "123456789abc";
const demoAccounts = [
  { email: "admin@gmail.com", name: "Quản trị viên demo", phone: "0909000001", role: VaiTro.ADMIN },
  { email: "owner@gmail.com", name: "Chủ sân demo", phone: "0909000002", role: VaiTro.OWNER },
  { email: "owner2@gmail.com", name: "Trần Minh Khoa", phone: "0909000012", role: VaiTro.OWNER },
  { email: "owner3@gmail.com", name: "Lê Thu Thảo", phone: "0909000013", role: VaiTro.OWNER },
  { email: "staff@gmail.com", name: "Nhân viên sân demo", phone: "0909000003", role: VaiTro.STAFF },
  { email: "staff2@gmail.com", name: "Nguyễn Hoàng Nam", phone: "0909000021", role: VaiTro.STAFF },
  { email: "staff3@gmail.com", name: "Phạm Khánh Linh", phone: "0909000022", role: VaiTro.STAFF },
  { email: "staff4@gmail.com", name: "Võ Quốc Bảo", phone: "0909000023", role: VaiTro.STAFF },
  { email: "staff5@gmail.com", name: "Đặng Thúy An", phone: "0909000024", role: VaiTro.STAFF },
  { email: "customer@gmail.com", name: "Khách hàng demo", phone: "0909000004", role: VaiTro.CUSTOMER },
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
  // AdSp Linh Trung (7 orders across recent days)
  { key: "seed-order-01", venueName: "AdSp Linh Trung", courtIndex: 0, customerEmail: "customer@gmail.com", daysAgo: 5, startHour: 18, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-02", venueName: "AdSp Linh Trung", courtIndex: 1, customerEmail: "customer2@gmail.com", daysAgo: 4, startHour: 19, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-03", venueName: "AdSp Linh Trung", courtIndex: 2, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 8, durationHours: 2, rate: 70000, kind: LoaiDonDat.RECURRING, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-04", venueName: "AdSp Linh Trung", courtIndex: 0, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 17, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CANCELLED, paid: true, needsReview: true },
  { key: "seed-order-05", venueName: "AdSp Linh Trung", courtIndex: 3, customerEmail: "customer2@gmail.com", daysAgo: 1, startHour: 20, durationHours: 1, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.EXPIRED, paid: false },
  { key: "seed-order-06", venueName: "AdSp Linh Trung", courtIndex: 1, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 18, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-07", venueName: "AdSp Linh Trung", courtIndex: 2, customerEmail: "customer3@gmail.com", daysAgo: 0, startHour: 19, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // AdSp Bình Thạnh (5 orders)
  { key: "seed-order-08", venueName: "AdSp Bình Thạnh", courtIndex: 0, customerEmail: "customer2@gmail.com", daysAgo: 4, startHour: 17, durationHours: 2, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-09", venueName: "AdSp Bình Thạnh", courtIndex: 1, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 19, durationHours: 2, rate: 110000, kind: LoaiDonDat.RECURRING, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-10", venueName: "AdSp Bình Thạnh", courtIndex: 2, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 9, durationHours: 2, rate: 80000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-11", venueName: "AdSp Bình Thạnh", courtIndex: 3, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 20, durationHours: 1, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CANCELLED, paid: false },
  { key: "seed-order-12", venueName: "AdSp Bình Thạnh", courtIndex: 0, customerEmail: "customer2@gmail.com", daysAgo: 0, startHour: 18, durationHours: 2, rate: 110000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // AdSp Saigon Center (4 orders)
  { key: "seed-order-13", venueName: "AdSp Saigon Center", courtIndex: 0, customerEmail: "customer3@gmail.com", daysAgo: 3, startHour: 18, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-14", venueName: "AdSp Saigon Center", courtIndex: 1, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 19, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-15", venueName: "AdSp Saigon Center", courtIndex: 2, customerEmail: "customer@gmail.com", daysAgo: 1, startHour: 10, durationHours: 2, rate: 100000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-16", venueName: "AdSp Saigon Center", courtIndex: 3, customerEmail: "customer2@gmail.com", daysAgo: 0, startHour: 20, durationHours: 2, rate: 130000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  // AdSp Phú Mỹ Hưng (2 orders)
  { key: "seed-order-17", venueName: "AdSp Phú Mỹ Hưng", courtIndex: 0, customerEmail: "customer4@gmail.com", daysAgo: 2, startHour: 18, durationHours: 2, rate: 120000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
  { key: "seed-order-18", venueName: "AdSp Phú Mỹ Hưng", courtIndex: 1, customerEmail: "customer3@gmail.com", daysAgo: 0, startHour: 17, durationHours: 2, rate: 120000, kind: LoaiDonDat.CASUAL, status: TrangThaiDonDat.CONFIRMED, paid: true },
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

async function seed() {
  await copySeedImages();

  const accounts = await Promise.all(
    demoAccounts.map(async (account) => ({
      ...account,
      passwordHash: await argon2.hash(demoPassword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      }),
    })),
  );

  let createdAccounts = 0;
  let totalCourts = 0;
  let createdOrders = 0;

  await prisma.$transaction(
    async (tx) => {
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
        } else if (!venue.soDienThoaiLienHe) {
          venue = await tx.cumSan.update({
            where: { maCumSan: venue.maCumSan },
            data: {
              diaChi: data.address,
              soDienThoaiLienHe: data.phone,
              kinhDo: data.lng,
              viDo: data.lat,
            },
          });
        }

        // Cover photo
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

        const createdAt = vnSlotDate(sample.daysAgo, Math.max(7, sample.startHour - 2));
        const slotStart = vnSlotDate(sample.daysAgo, sample.startHour);
        const slotEnd = vnSlotDate(sample.daysAgo, sample.startHour + sample.durationHours);
        const discount = sample.kind === LoaiDonDat.RECURRING ? 0.1 : 0;
        const total = Math.round(sample.rate * sample.durationHours * (1 - discount));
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

      // Seed 3 sample support conversations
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
    `Đã nạp dữ liệu mẫu: ${venues.length} cụm sân, ${totalCourts} sân, ${venues.length} ảnh bìa và bảng giá đầy đủ.`,
  );
  console.info(
    `Đã tạo ${createdAccounts} tài khoản demo mới, ${createdOrders} đơn đặt mẫu mới (dữ liệu đã tồn tại được giữ nguyên).`,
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
