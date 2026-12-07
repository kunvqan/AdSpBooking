import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import * as argon2 from "argon2";
import {
  PhiaGuiHoTro,
  PrismaClient,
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
    ownerAssigned: true,
    staffAssigned: true,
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
    ownerAssigned: true,
    staffAssigned: true,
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
    ownerAssigned: true,
    staffAssigned: false,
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
    ownerAssigned: false,
    staffAssigned: false,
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
    ownerAssigned: false,
    staffAssigned: false,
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
    ownerAssigned: false,
    staffAssigned: false,
  },
];

const time = (hour: number) => new Date(Date.UTC(1970, 0, 1, hour));

// Local demo credentials. Normal website registration still requires email OTP.
const demoPassword = "123456789abc";
const demoAccounts = [
  {
    email: "admin@gmail.com",
    name: "Quản trị viên demo",
    phone: "0909000001",
    role: VaiTro.ADMIN,
  },
  {
    email: "owner@gmail.com",
    name: "Chủ sân demo",
    phone: "0909000002",
    role: VaiTro.OWNER,
  },
  {
    email: "staff@gmail.com",
    name: "Nhân viên sân demo",
    phone: "0909000003",
    role: VaiTro.STAFF,
  },
  {
    email: "customer@gmail.com",
    name: "Khách hàng demo",
    phone: "0909000004",
    role: VaiTro.CUSTOMER,
  },
];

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

      const ownerUser = await tx.taiKhoan.findUnique({
        where: { email: "owner@gmail.com" },
      });
      const staffUser = await tx.taiKhoan.findUnique({
        where: { email: "staff@gmail.com" },
      });
      const customerUser = await tx.taiKhoan.findUnique({
        where: { email: "customer@gmail.com" },
      });
      const uploaderId =
        ownerUser?.maTaiKhoan ??
        (await tx.taiKhoan.findFirstOrThrow()).maTaiKhoan;

      let firstVenueId: number | undefined;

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
        firstVenueId ??= venue.maCumSan;

        // Attach cover photo if missing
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

        // Assign OWNER and STAFF
        if (data.ownerAssigned && ownerUser) {
          await tx.taiKhoanCumSan.createMany({
            data: [
              { maTaiKhoan: ownerUser.maTaiKhoan, maCumSan: venue.maCumSan },
            ],
            skipDuplicates: true,
          });
        }
        if (data.staffAssigned && staffUser) {
          await tx.taiKhoanCumSan.createMany({
            data: [
              { maTaiKhoan: staffUser.maTaiKhoan, maCumSan: venue.maCumSan },
            ],
            skipDuplicates: true,
          });
        }

        // Courts + pricing tiers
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
      }

      // Seed 1 sample support chat so Staff/Owner inbox has a conversation ready to test
      if (firstVenueId && customerUser) {
        const existingChat = await tx.hoiThoai.findUnique({
          where: {
            maCumSan_maKhachHang: {
              maCumSan: firstVenueId,
              maKhachHang: customerUser.maTaiKhoan,
            },
          },
        });
        if (!existingChat) {
          const chat = await tx.hoiThoai.create({
            data: {
              maCumSan: firstVenueId,
              maKhachHang: customerUser.maTaiKhoan,
              tenKhach: customerUser.hoTen,
            },
          });
          await tx.tinNhan.create({
            data: {
              maHoiThoai: chat.maHoiThoai,
              maNguoiGui: customerUser.maTaiKhoan,
              phiaGui: PhiaGuiHoTro.CUSTOMER,
              tenNguoiGui: customerUser.hoTen,
              khoaYeuCau: "22222222-2222-4222-8222-000000000001",
              noiDung:
                "Chào sân ạ, tối nay khung 18h-20h còn sân trống và có cho thuê vợt không ạ?",
            },
          });
        }
      }
    },
    { timeout: 60000 },
  );

  console.info(
    `Đã nạp dữ liệu mẫu: ${venues.length} cụm sân, ${totalCourts} sân, 6 ảnh bìa và bảng giá đầy đủ.`,
  );
  console.info(
    `Đã tạo ${createdAccounts} tài khoản demo mới (email đã tồn tại được giữ nguyên).`,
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
