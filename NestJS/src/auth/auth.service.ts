import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { VaiTro, Prisma } from '../generated/prisma/client.js';
import { AuthSecurityService } from './auth-security.service.js';
import { AuthSessionService } from './auth-session.service.js';
import { GoogleIdentityService } from './google-identity.service.js';
import { OtpService } from './otp.service.js';
import { normalizeEmail, normalizePhone } from './auth.types.js';
import type {
  GoogleLoginDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyOtpDto,
  UpdateProfileDto,
  ChangePasswordDto,
} from './auth.dto.js';

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash = '';
  constructor(
    private readonly prisma: PrismaService,
    private readonly security: AuthSecurityService,
    private readonly sessions: AuthSessionService,
    private readonly otp: OtpService,
    private readonly google: GoogleIdentityService,
  ) {}
  private hash(password: string) {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }
  async onModuleInit() {
    this.dummyHash = await this.hash(this.security.token());
  }
  private ip(req: Request) {
    return req.ip ?? req.socket.remoteAddress ?? 'unknown';
  }
  private matchPasswords(password: string, confirmation: string) {
    if (password !== confirmation)
      throw new BadRequestException('Nhập lại mật khẩu chưa khớp.');
  }
  private databaseError(error: unknown): never {
    if (error instanceof HttpException) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      throw new ConflictException(
        'Email, số điện thoại hoặc tài khoản Google đã được sử dụng.',
      );
    throw new ServiceUnavailableException(
      'Chưa thể cập nhật tài khoản. Vui lòng thử lại sau.',
    );
  }
  async register(dto: RegisterDto, req: Request) {
    await this.security.limit('register-ip', this.ip(req), 20, 3600);
    this.matchPasswords(dto.password, dto.confirmPassword);
    const existing = await this.prisma.taiKhoan.findFirst({
      where: { OR: [{ email: dto.email }, { soDienThoai: dto.phone }] },
      select: { maTaiKhoan: true },
    });
    if (existing)
      throw new ConflictException('Email hoặc số điện thoại đã được sử dụng.');
    return this.otp.start(
      {
        kind: 'register',
        email: dto.email,
        phone: dto.phone,
        name: dto.name,
        passwordHash: await this.hash(dto.password),
      },
      req.sessionID,
      this.ip(req),
    );
  }
  async login(dto: LoginDto, req: Request) {
    const identifier = String(
      dto.method === 'email'
        ? normalizeEmail(dto.identifier)
        : normalizePhone(dto.identifier),
    );
    await this.security.limit('login-ip', this.ip(req), 30, 60);
    await this.security.limit(
      'login-identifier',
      `${dto.method}:${identifier}`,
      10,
      300,
    );
    const account = await this.prisma.taiKhoan.findUnique({
      where:
        dto.method === 'email'
          ? { email: identifier }
          : { soDienThoai: identifier },
    });
    const valid = await argon2
      .verify(account?.matKhauHash ?? this.dummyHash, dto.password)
      .catch(() => false);
    if (!account?.matKhauHash || !valid || !account.ngayXacThucEmail)
      throw new UnauthorizedException(
        'Thông tin đăng nhập không đúng hoặc email chưa được xác thực.',
      );
    return this.sessions.establish(req, account);
  }
  async updateProfile(dto: UpdateProfileDto, req: Request) {
    const identity = req.session.auth!;
    await this.security.limit('profile-user', String(identity.userId), 20, 60);
    try {
      const result = await this.prisma.taiKhoan.updateMany({
        where: {
          maTaiKhoan: identity.userId,
          phienBanXacThuc: identity.version,
        },
        data: { hoTen: dto.name, soDienThoai: dto.phone },
      });
      if (result.count !== 1)
        throw new UnauthorizedException(
          'Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.',
        );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Số điện thoại đã được tài khoản khác sử dụng.',
        );
      this.databaseError(error);
    }
    return this.sessions.info(req);
  }

  async changePassword(dto: ChangePasswordDto, req: Request) {
    const identity = req.session.auth!;
    await this.security.limit('change-password-ip', this.ip(req), 20, 300);
    await this.security.limit(
      'change-password-user',
      String(identity.userId),
      5,
      300,
    );
    this.matchPasswords(dto.password, dto.confirmPassword);
    const account = await this.prisma.taiKhoan.findUnique({
      where: { maTaiKhoan: identity.userId },
    });
    if (!account || account.phienBanXacThuc !== identity.version)
      throw new UnauthorizedException(
        'Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.',
      );
    if (!account.matKhauHash)
      throw new BadRequestException(
        'Tài khoản chưa có mật khẩu. Hãy thiết lập mật khẩu qua xác thực email.',
      );
    const valid = await argon2
      .verify(account.matKhauHash, dto.currentPassword)
      .catch(() => false);
    if (!valid) throw new BadRequestException('Mật khẩu hiện tại không đúng.');
    if (dto.password === dto.currentPassword)
      throw new BadRequestException(
        'Mật khẩu mới phải khác mật khẩu hiện tại.',
      );
    const hash = await this.hash(dto.password);
    const result = await this.prisma.taiKhoan.updateMany({
      // Prevent concurrent resets/changes from overwriting a newer password.
      where: {
        maTaiKhoan: identity.userId,
        phienBanXacThuc: identity.version,
        matKhauHash: account.matKhauHash,
      },
      data: { matKhauHash: hash, phienBanXacThuc: { increment: 1 } },
    });
    if (result.count !== 1)
      throw new ConflictException(
        'Mật khẩu vừa thay đổi. Vui lòng đăng nhập lại.',
      );
    await this.sessions.renew(req);
    return {
      session: await this.sessions.info(req),
      message:
        'Đã đổi mật khẩu. Các phiên đăng nhập cũ đã bị thu hồi. Vui lòng đăng nhập lại.',
    };
  }

  async forgot(email: string, req: Request) {
    await this.security.limit('forgot-ip', this.ip(req), 20, 3600);
    const account = await this.prisma.taiKhoan.findUnique({
      where: { email },
      select: {
        maTaiKhoan: true,
        phienBanXacThuc: true,
        ngayXacThucEmail: true,
      },
    });
    const payload = account?.ngayXacThucEmail
      ? {
          kind: 'reset-password' as const,
          email,
          userId: account.maTaiKhoan,
          version: account.phienBanXacThuc,
        }
      : { kind: 'noop-reset' as const, email };
    return this.otp.start(payload, req.sessionID, this.ip(req));
  }
  async googleChallenge(req: Request) {
    if (!this.google.isConfigured())
      throw new ServiceUnavailableException(
        'Đăng nhập Google chưa được cấu hình.',
      );
    await this.security.limit('google-challenge-ip', this.ip(req), 60, 60);
    return {
      nonce: await this.security.issueTicket('google', req.sessionID, {
        valid: true,
      }),
    };
  }
  async googleLogin(dto: GoogleLoginDto, req: Request) {
    await this.security.limit('google-login-ip', this.ip(req), 30, 60);
    await this.security.takeTicket('google', dto.nonce, req.sessionID);
    const identity = await this.google.verify(dto.credential, dto.nonce);
    const linked = await this.prisma.taiKhoan.findUnique({
      where: { googleId: identity.googleId },
    });
    if (linked?.ngayXacThucEmail)
      return {
        kind: 'authenticated' as const,
        session: await this.sessions.establish(req, linked),
      };
    const account = await this.prisma.taiKhoan.findUnique({
      where: { email: identity.email },
    });
    if (account?.googleId && account.googleId !== identity.googleId)
      throw new ConflictException(
        'Email này đã liên kết với tài khoản Google khác.',
      );
    if (account || !identity.emailAuthoritative) {
      return this.otp.start(
        {
          kind: 'google-link',
          email: identity.email,
          googleId: identity.googleId,
          name: identity.name.slice(0, 100),
          userId: account?.maTaiKhoan ?? null,
          version: account?.phienBanXacThuc ?? null,
        },
        req.sessionID,
        this.ip(req),
      );
    }
    try {
      const created = await this.prisma.taiKhoan.create({
        data: {
          email: identity.email,
          hoTen: identity.name.slice(0, 100),
          googleId: identity.googleId,
          ngayXacThucEmail: new Date(),
          vaiTro: VaiTro.CUSTOMER,
        },
      });
      return {
        kind: 'authenticated' as const,
        session: await this.sessions.establish(req, created),
      };
    } catch (error) {
      this.databaseError(error);
    }
  }
  async verifyOtp(dto: VerifyOtpDto, req: Request) {
    const pending = await this.otp.consume(
      dto.challengeId,
      dto.code,
      req.sessionID,
      this.ip(req),
    );
    try {
      if (pending.kind === 'register') {
        await this.prisma.taiKhoan.create({
          data: {
            hoTen: pending.name,
            email: pending.email,
            soDienThoai: pending.phone,
            matKhauHash: pending.passwordHash,
            ngayXacThucEmail: new Date(),
            vaiTro: VaiTro.CUSTOMER,
          },
        });
        return {
          kind: 'registered' as const,
          message: 'Đăng ký thành công. Bạn có thể đăng nhập.',
        };
      }
      if (pending.kind === 'reset-password') {
        const resetToken = await this.security.issueTicket(
          'reset-password',
          req.sessionID,
          { userId: pending.userId, version: pending.version },
        );
        return {
          kind: 'reset-authorized' as const,
          resetToken,
          expiresAt: Date.now() + 300000,
        };
      }
      if (pending.kind === 'google-link') {
        const account = await this.prisma.$transaction(
          async (tx) => {
            if (pending.userId !== null) {
              const existing = await tx.taiKhoan.findUnique({
                where: { maTaiKhoan: pending.userId },
              });
              if (
                !existing ||
                existing.email !== pending.email ||
                existing.phienBanXacThuc !== pending.version ||
                (existing.googleId && existing.googleId !== pending.googleId)
              )
                throw new ConflictException(
                  'Tài khoản vừa thay đổi. Vui lòng bắt đầu lại.',
                );
              return tx.taiKhoan.update({
                where: { maTaiKhoan: existing.maTaiKhoan },
                data: {
                  googleId: pending.googleId,
                  ngayXacThucEmail: existing.ngayXacThucEmail ?? new Date(),
                },
              });
            }
            return tx.taiKhoan.create({
              data: {
                email: pending.email,
                hoTen: pending.name,
                googleId: pending.googleId,
                ngayXacThucEmail: new Date(),
                vaiTro: VaiTro.CUSTOMER,
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        return {
          kind: 'authenticated' as const,
          session: await this.sessions.establish(req, account),
        };
      }
      throw new BadRequestException('Yêu cầu xác thực không hợp lệ.');
    } catch (error) {
      this.databaseError(error);
    }
  }
  async resetPassword(dto: ResetPasswordDto, req: Request) {
    await this.security.limit('reset-ip', this.ip(req), 20, 3600);
    this.matchPasswords(dto.password, dto.confirmPassword);
    const hash = await this.hash(dto.password);
    const ticket = await this.security.takeTicket<{
      userId: number;
      version: number;
    }>('reset-password', dto.resetToken, req.sessionID);
    const result = await this.prisma.taiKhoan.updateMany({
      where: { maTaiKhoan: ticket.userId, phienBanXacThuc: ticket.version },
      data: { matKhauHash: hash, phienBanXacThuc: { increment: 1 } },
    });
    if (result.count !== 1)
      throw new BadRequestException(
        'Yêu cầu đã hết hạn hoặc tài khoản vừa thay đổi. Vui lòng bắt đầu lại.',
      );
    await this.sessions.renew(req);
    return {
      kind: 'password-reset' as const,
      session: await this.sessions.info(req),
      message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.',
    };
  }
  resend(id: string, req: Request) {
    return this.otp.resend(id, req.sessionID, this.ip(req));
  }
  async session(req: Request) {
    await this.security.limit('session-ip', this.ip(req), 120, 60);
    return this.sessions.info(req);
  }
  async logout(req: Request) {
    await this.sessions.renew(req);
    return this.sessions.info(req);
  }
}
