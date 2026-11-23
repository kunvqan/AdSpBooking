import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { isEmail } from 'class-validator';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { VaiTro } from '../generated/prisma/client.js';

async function main() {
  const email = process.argv
    .find((arg) => arg.startsWith('--email='))
    ?.slice(8)
    .trim()
    .toLowerCase();
  if (!email || !isEmail(email))
    throw new Error(
      'Cách dùng: npm run auth:admin -- --email=email-cua-ban@example.com',
    );
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
  });
  try {
    const prisma = app.get(PrismaService);
    await prisma.$transaction(async (tx) => {
      const account = await tx.taiKhoan.findUnique({ where: { email } });
      if (!account?.ngayXacThucEmail)
        throw new Error('Hãy đăng ký và xác thực email của tài khoản trước.');
      if (account.vaiTro !== VaiTro.ADMIN)
        await tx.taiKhoan.update({
          where: { maTaiKhoan: account.maTaiKhoan },
          data: {
            vaiTro: VaiTro.ADMIN,
            phienBanXacThuc: { increment: 1 },
            phienBanQuanLy: { increment: 1 },
          },
        });
      await tx.taiKhoanCumSan.deleteMany({
        where: { maTaiKhoan: account.maTaiKhoan },
      });
    });
    console.info('Đã cấp quyền ADMIN. Hãy đăng nhập lại trên website.');
  } finally {
    await app.close();
  }
}
main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Không thể cấp quyền ADMIN.',
  );
  process.exitCode = 1;
});
