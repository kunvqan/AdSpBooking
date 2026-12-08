import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Request } from 'express';
import type { SessionData } from 'express-session';
import { randomBytes } from 'node:crypto';
import { authConfig } from '../../config/auth.config.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser, SessionInfo } from '../auth.types.js';

export const accountSelect = {
  maTaiKhoan: true,
  hoTen: true,
  email: true,
  soDienThoai: true,
  anhDaiDien: true,
  vaiTro: true,
  matKhauHash: true,
  googleId: true,
  ngayXacThucEmail: true,
  phienBanXacThuc: true,
  biKhoa: true,
  phanCong: { select: { maCumSan: true } },
} as const;

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(authConfig.KEY)
    private readonly settings: ConfigType<typeof authConfig>,
  ) {}
  async renew(req: Request): Promise<void> {
    await new Promise<void>((resolve, reject) =>
      req.session.regenerate((error: unknown) =>
        error ? reject(error) : resolve(),
      ),
    );
    req.session.csrfToken = randomBytes(32).toString('hex');
  }
  async save(req: Request): Promise<void> {
    await new Promise<void>((resolve, reject) =>
      req.session.save((error: unknown) => (error ? reject(error) : resolve())),
    );
  }
  async current(req: Request): Promise<AuthUser | null> {
    const identity = req.session.auth;
    const user = await this.resolveIdentity(identity);
    if (identity && !user) await this.renew(req);
    return user;
  }

  async resolveIdentity(
    identity: SessionData['auth'],
  ): Promise<AuthUser | null> {
    if (!identity) return null;
    const account =
      identity.expiresAt > Date.now()
        ? await this.prisma.taiKhoan.findUnique({
            where: { maTaiKhoan: identity.userId },
            select: accountSelect,
          })
        : null;
    if (
      !account ||
      account.biKhoa ||
      account.phienBanXacThuc !== identity.version ||
      !account.ngayXacThucEmail
    )
      return null;
    return {
      id: account.maTaiKhoan,
      name: account.hoTen,
      email: account.email,
      phone: account.soDienThoai,
      avatarUrl: account.anhDaiDien,
      role: account.vaiTro,
      emailVerified: Boolean(account.ngayXacThucEmail),
      hasPassword: Boolean(account.matKhauHash),
      googleLinked: Boolean(account.googleId),
      venueIds: account.phanCong.map((item) => item.maCumSan),
    };
  }
  async info(req: Request): Promise<SessionInfo> {
    const user = await this.current(req);
    req.session.csrfToken ??= randomBytes(32).toString('hex');
    await this.save(req);
    return {
      user,
      csrfToken: req.session.csrfToken,
      googleEnabled: Boolean(this.settings.googleClientId),
    };
  }
  async establish(
    req: Request,
    account: { maTaiKhoan: number; phienBanXacThuc: number },
  ): Promise<SessionInfo> {
    const current = await this.prisma.taiKhoan.findFirst({
      where: {
        maTaiKhoan: account.maTaiKhoan,
        phienBanXacThuc: account.phienBanXacThuc,
        biKhoa: false,
        ngayXacThucEmail: { not: null },
      },
      select: { maTaiKhoan: true },
    });
    if (!current)
      throw new UnauthorizedException(
        'Tài khoản đã bị khóa hoặc vừa thay đổi. Vui lòng đăng nhập lại.',
      );
    await this.renew(req);
    req.session.auth = {
      userId: account.maTaiKhoan,
      version: account.phienBanXacThuc,
      expiresAt: Date.now() + this.settings.session.ttlSeconds * 1000,
    };
    await this.save(req);
    return this.info(req);
  }
}
