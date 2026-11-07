import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import * as argon2 from "argon2";
import {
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

const venues = [
  {
    name: "AdSp Linh Trung",
    address: "Khu vực Linh Trung, TP. Hồ Chí Minh (địa điểm mẫu)",
    count: 3,
    base: 70000,
    lat: 10.87,
    lng: 106.803,
  },
  {
    name: "AdSp Bình Thạnh",
    address: "Khu vực Bình Thạnh, TP. Hồ Chí Minh (địa điểm mẫu)",
    count: 4,
    base: 80000,
    lat: 10.801,
    lng: 106.71,
  },
];

const time = (hour: number) => new Date(Date.UTC(1970, 0, 1, hour));

// Local demo credentials. Normal website registration still requires email OTP.
const demoPassword = "123456789abc";
const demoAccounts = [
  { email: "admin@gmail.com", name: "Quản trị viên demo", role: VaiTro.ADMIN },
  { email: "owner@gmail.com", name: "Chủ sân demo", role: VaiTro.OWNER },
  { email: "staff@gmail.com", name: "Nhân viên sân demo", role: VaiTro.STAFF },
  {
    email: "customer@gmail.com",
    name: "Khách hàng demo",
    role: VaiTro.CUSTOMER,
  },
];

async function seed() {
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
  await prisma.$transaction(
    async (tx) => {
      let demoVenueId: number | undefined;
      for (const data of venues) {
        // Match natural demo keys; never replace or clear existing user data.
        const venue =
          (await tx.cumSan.findFirst({
            where: { tenCumSan: data.name, diaChi: data.address },
          })) ??
          (await tx.cumSan.create({
            data: {
              tenCumSan: data.name,
              diaChi: data.address,
              kinhDo: data.lng,
              viDo: data.lat,
            },
          }));
        demoVenueId ??= venue.maCumSan;
        for (let number = 1; number <= data.count; number++) {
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
                  data.count === 4 && number === 4 ? "MAINTENANCE" : "ACTIVE",
              },
            }));
          for (let day = 0; day < 7; day++) {
            const weekend = day === 0 || day === 6 ? 20000 : 0;
            for (const [from, to, extra] of [
              [6, 16, 0],
              [16, 21, 30000],
              [21, 23, 10000],
            ]) {
              const key = {
                maSan: court.maSan,
                thuTrongTuan: day,
                ngayCuThe: null,
                gioBatDau: time(from),
                gioKetThuc: time(to),
              };
              if (!(await tx.bangGia.findFirst({ where: key }))) {
                await tx.bangGia.create({
                  data: { ...key, donGiaGio: data.base + weekend + extra },
                });
              }
            }
          }
          // Fixed example date makes reruns deterministic and exercises price overrides.
          if (number === 1) {
            const key = {
              maSan: court.maSan,
              ngayCuThe: new Date("2026-11-07T00:00:00Z"),
              thuTrongTuan: null,
              gioBatDau: time(18),
              gioKetThuc: time(20),
            };
            if (!(await tx.bangGia.findFirst({ where: key }))) {
              await tx.bangGia.create({
                data: { ...key, donGiaGio: data.base + 60000 },
              });
            }
          }
        }
      }
      for (const account of accounts) {
        // Skip existing email addresses without resetting passwords, roles or assignments.
        const result = await tx.taiKhoan.createMany({
          data: [
            {
              email: account.email,
              hoTen: account.name,
              vaiTro: account.role,
              matKhauHash: account.passwordHash,
              ngayXacThucEmail: new Date(),
            },
          ],
          skipDuplicates: true,
        });
        if (result.count === 0) continue;
        createdAccounts += result.count;
        if (
          demoVenueId !== undefined &&
          (account.role === VaiTro.OWNER || account.role === VaiTro.STAFF)
        ) {
          const user = await tx.taiKhoan.findUniqueOrThrow({
            where: { email: account.email },
          });
          await tx.taiKhoanCumSan.create({
            data: { maTaiKhoan: user.maTaiKhoan, maCumSan: demoVenueId },
          });
        }
      }
    },
    { timeout: 30000 },
  );
  console.info(
    "Đã nạp dữ liệu mẫu: 2 cụm sân, 7 sân và bảng giá. Dữ liệu đã tồn tại được giữ nguyên.",
  );
  console.info(
    `Đã tạo ${createdAccounts} tài khoản demo mới; email đã tồn tại được giữ nguyên. OWNER và STAFF mới được phân công vào AdSp Linh Trung.`,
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
