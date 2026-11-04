import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcryptjs';
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { OAuth2Client } from 'google-auth-library';
import nodemailer from 'nodemailer';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { addressFrom, birthDate, type Address } from '../locations/locations.js';

const ACCESS_SECONDS = 15 * 60;
const REFRESH_DAYS = 7;
const COOKIE = 'adsp_refresh';
const OTP_SECONDS = 5 * 60;

export type Actor = { id: number; hoTen: string; soDienThoai: string | null; email: string | null; admin: boolean; profileComplete: boolean };
type OtpChallenge = { purpose: 'register' | 'reset' | 'email'; email: string; codeHash: string; hoTen?: string; soDienThoai?: string; matKhauHash?: string; ngaySinh?: string; address?: Address; accountId?: number };

type ProfileAccount = { maTaiKhoan: number; hoTen: string; soDienThoai: string | null; email: string | null; emailXacMinhLuc: Date | null; vaiTro: string; ngaySinh: Date | null; maTinh: string | null; tenTinh: string | null; maXa: string | null; tenXa: string | null; diaChiChiTiet: string | null };

function profileComplete(account: ProfileAccount): boolean {
  return Boolean(account.hoTen && account.soDienThoai && account.email && account.emailXacMinhLuc && account.ngaySinh && account.maTinh && account.tenTinh && account.maXa && account.tenXa && account.diaChiChiTiet);
}

function publicProfile(account: ProfileAccount) {
  return {
    id: account.maTaiKhoan,
    hoTen: account.hoTen,
    soDienThoai: account.soDienThoai,
    email: account.email,
    emailVerified: Boolean(account.emailXacMinhLuc),
    ngaySinh: account.ngaySinh?.toISOString().slice(0, 10) ?? null,
    maTinh: account.maTinh,
    tenTinh: account.tenTinh,
    maXa: account.maXa,
    tenXa: account.tenXa,
    diaChiChiTiet: account.diaChiChiTiet,
    admin: account.vaiTro === 'ADMIN',
    profileComplete: profileComplete(account),
  };
}

function phone(value: unknown): string {
  if (typeof value !== 'string') throw new BadRequestException('Số điện thoại không hợp lệ');
  const clean = value.replace(/[\s.-]/g, '');
  if (!/^0\d{9,10}$/.test(clean)) throw new BadRequestException('Số điện thoại không hợp lệ');
  return clean;
}

function email(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw new BadRequestException('Email không hợp lệ');
  }
  return value.trim().toLowerCase();
}

function requiredEmail(value: unknown): string {
  const valueEmail = email(value);
  if (!valueEmail) throw new BadRequestException('Email không hợp lệ');
  return valueEmail;
}

function password(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value, 'utf8') > 72) {
    throw new BadRequestException('Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8');
  }
  return value;
}

@Injectable()
export class AuthService {
  constructor(private readonly db: PrismaService, private readonly config: ConfigService, private readonly redis: RedisService) {
    this.key();
  }

  private key(): Uint8Array {
    const value = this.config.getOrThrow<string>('JWT_SECRET');
    if (value.length < 32) throw new Error('JWT_SECRET cần ít nhất 32 ký tự');
    return new TextEncoder().encode(value);
  }

  private digest(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private otpHash(challengeId: string, code: string): string {
    return createHmac('sha256', this.key()).update(`${challengeId}:${code}`).digest('hex');
  }

  private localRequest(ip: string): boolean {
    return ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1';
  }

  private async sendEmail(address: string, code: string, purpose: OtpChallenge['purpose'], ip: string): Promise<boolean> {
    const mode = this.config.get<string>('EMAIL_MODE');
    if (mode === 'development') {
      if (this.config.get('NODE_ENV') === 'production' || !this.localRequest(ip)) {
        throw new ServiceUnavailableException('Mã thử nghiệm chỉ dùng trên localhost');
      }
      return true;
    }
    if (mode !== 'smtp') throw new ServiceUnavailableException('Chưa cấu hình dịch vụ gửi email');
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');
    const secret = this.config.get<string>('SMTP_PASSWORD');
    const from = this.config.get<string>('SMTP_FROM');
    if (!host || !user || !secret || !from) throw new ServiceUnavailableException('Cấu hình SMTP chưa đầy đủ');
    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass: secret } });
    try {
      await transport.sendMail({ from, to: address, subject: purpose === 'reset' ? 'Mã đặt lại mật khẩu AdSpBooking' : 'Mã xác minh email AdSpBooking', text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực trong 5 phút.` });
    } catch {
      throw new ServiceUnavailableException('Không gửi được email xác minh. Vui lòng thử lại hoặc liên hệ quản trị viên.');
    }
    return false;
  }

  private async startOtp(purpose: OtpChallenge['purpose'], address: string, data: Omit<OtpChallenge, 'purpose' | 'email' | 'codeHash'>, ip: string) {
    if (!(await this.redis.limit(`otp:ip:${this.digest(ip)}`, 12, 3600)) || !(await this.redis.limit(`otp:email:${this.digest(address)}`, 4, 3600))) {
      throw new HttpException('Bạn đã yêu cầu quá nhiều mã, vui lòng thử lại sau', 429);
    }
    const challengeId = randomBytes(18).toString('base64url');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challenge: OtpChallenge = { purpose, email: address, codeHash: this.otpHash(challengeId, code), ...data };
    const activeKey = `otp:active:${purpose}:${this.digest(address)}`;
    await this.redis.put(`otp:challenge:${challengeId}`, JSON.stringify(challenge), OTP_SECONDS);
    await this.redis.put(activeKey, challengeId, OTP_SECONDS);
    try {
      const local = await this.sendEmail(address, code, purpose, ip);
      return { challengeId, expiresIn: OTP_SECONDS, ...(local ? { devCode: code } : {}) };
    } catch (error) {
      await this.redis.remove(`otp:challenge:${challengeId}`);
      await this.redis.remove(activeKey);
      throw error;
    }
  }

  private async consumeOtp(challengeIdValue: unknown, codeValue: unknown, purpose: OtpChallenge['purpose']): Promise<OtpChallenge> {
    if (typeof challengeIdValue !== 'string' || !/^[A-Za-z0-9_-]{24}$/.test(challengeIdValue) || typeof codeValue !== 'string' || !/^\d{6}$/.test(codeValue)) {
      throw new BadRequestException('Mã xác minh không hợp lệ');
    }
    if (!(await this.redis.limit(`otp:attempts:${challengeIdValue}`, 5, OTP_SECONDS))) throw new HttpException('Đã nhập sai quá nhiều lần', 429);
    const raw = await this.redis.read(`otp:challenge:${challengeIdValue}`);
    if (!raw) throw new BadRequestException('Mã đã hết hạn hoặc đã sử dụng');
    const challenge = JSON.parse(raw) as OtpChallenge;
    const activeKey = `otp:active:${purpose}:${this.digest(challenge.email)}`;
    if (challenge.purpose !== purpose || await this.redis.read(activeKey) !== challengeIdValue || challenge.codeHash !== this.otpHash(challengeIdValue, codeValue)) {
      throw new BadRequestException('Mã xác minh không hợp lệ');
    }
    if (!await this.redis.take(`otp:challenge:${challengeIdValue}`)) throw new BadRequestException('Mã đã sử dụng');
    await this.redis.remove(activeKey);
    return challenge;
  }

  private setCookie(response: Response, token: string): void {
    response.cookie(COOKIE, token, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: '/api/auth',
      maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000,
    });
  }

  private clearCookie(response: Response): void {
    response.clearCookie(COOKIE, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: '/api/auth',
    });
  }

  private readCookie(request: Request): string {
    const raw = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
    if (!raw) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    return raw.slice(COOKIE.length + 1);
  }

  private checkOrigin(request: Request): void {
    const allowed = this.config.getOrThrow<string>('FRONTEND_ORIGINS').split(',').map((item) => item.trim());
    if (!request.headers.origin || !allowed.includes(request.headers.origin)) {
      throw new UnauthorizedException('Nguồn yêu cầu không được phép');
    }
  }

  private async issue(account: ProfileAccount, response: Response) {
    const refresh = randomBytes(32).toString('base64url');
    const session = await this.db.phienDangNhap.create({
      data: {
        maTaiKhoan: account.maTaiKhoan,
        refreshTokenHash: this.digest(refresh),
        hanSuDung: new Date(Date.now() + REFRESH_DAYS * 86400_000),
      },
    });
    const accessToken = await new SignJWT({ sid: session.maPhien })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(account.maTaiKhoan))
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_SECONDS}s`)
      .sign(this.key());
    this.setCookie(response, refresh);
    return {
      accessToken,
      expiresIn: ACCESS_SECONDS,
      user: publicProfile(account),
    };
  }

  async startRegistration(data: Record<string, unknown>, ip: string) {
    const hoTen = typeof data.hoTen === 'string' ? data.hoTen.trim() : '';
    if (!hoTen || hoTen.length > 100) throw new BadRequestException('Họ tên không hợp lệ');
    const soDienThoai = phone(data.soDienThoai);
    const mail = requiredEmail(data.email);
    const secret = password(data.matKhau);
    const ngaySinh = birthDate(data.ngaySinh).toISOString().slice(0, 10);
    const address = addressFrom(data);
    const found = await this.db.taiKhoan.findFirst({ where: { OR: [{ soDienThoai }, ...(mail ? [{ email: mail }] : [])] } });
    if (found) throw new ConflictException('Số điện thoại hoặc email đã được sử dụng');
    return this.startOtp('register', mail, { hoTen, soDienThoai, matKhauHash: await hash(secret, 12), ngaySinh, address }, ip);
  }

  async confirmRegistration(data: Record<string, unknown>, response: Response) {
    const challenge = await this.consumeOtp(data.challengeId, data.code, 'register');
    if (!challenge.hoTen || !challenge.soDienThoai || !challenge.matKhauHash || !challenge.ngaySinh || !challenge.address) throw new BadRequestException('Hồ sơ đăng ký không hợp lệ');
    try {
      const account = await this.db.taiKhoan.create({ data: { hoTen: challenge.hoTen, soDienThoai: challenge.soDienThoai, email: challenge.email, emailXacMinhLuc: new Date(), matKhauHash: challenge.matKhauHash, ngaySinh: birthDate(challenge.ngaySinh), ...challenge.address, vaiTro: 'CUSTOMER' } });
      return this.issue(account, response);
    } catch (error: unknown) {
      if (String(error).includes('P2002')) throw new ConflictException('Số điện thoại hoặc email đã được sử dụng');
      throw error;
    }
  }

  async login(data: Record<string, unknown>, response: Response, ip: string) {
    const identity = typeof data.dinhDanh === 'string' ? data.dinhDanh.trim().toLowerCase() : '';
    const password = data.matKhau;
    if (!identity || typeof password !== 'string') throw new BadRequestException('Thiếu thông tin đăng nhập');
    const key = this.digest(`${ip}:${identity}`);
    if (!(await this.redis.limit(`login:${key}`, 10, 15 * 60))) throw new HttpException('Quá nhiều lần đăng nhập, vui lòng thử lại sau', 429);
    const account = await this.db.taiKhoan.findFirst({ where: { OR: [{ soDienThoai: identity }, { email: identity }] } });
    if (!account || account.trangThai !== 'HOAT_DONG' || !account.matKhauHash || (identity.includes('@') && !account.emailXacMinhLuc) || !(await compare(password, account.matKhauHash))) {
      throw new UnauthorizedException('Thông tin đăng nhập không hợp lệ');
    }
    return this.issue(account, response);
  }

  options() {
    return { googleClientId: this.config.get<string>('GOOGLE_CLIENT_ID') || null, emailMode: this.config.get<string>('EMAIL_MODE') === 'development' && this.config.get('NODE_ENV') !== 'production' ? 'development' : 'smtp' };
  }

  async google(data: Record<string, unknown>, response: Response) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!clientId) throw new ServiceUnavailableException('Đăng nhập Google chưa được cấu hình');
    if (typeof data.credential !== 'string' || data.credential.length > 10000) throw new BadRequestException('Google credential không hợp lệ');
    let payload;
    try {
      const ticket = await new OAuth2Client().verifyIdToken({ idToken: data.credential, audience: clientId });
      payload = ticket.getPayload();
    } catch { throw new UnauthorizedException('Google credential không hợp lệ'); }
    if (!payload?.sub || !payload.email || !payload.email_verified) throw new UnauthorizedException('Google chưa xác minh email');
    const address = requiredEmail(payload.email);
    const workspaceDomain = typeof payload.hd === 'string' ? payload.hd.toLowerCase() : '';
    const googleOwnsAddress = address.endsWith('@gmail.com') || Boolean(workspaceDomain && address.endsWith(`@${workspaceDomain}`));
    let account = await this.db.taiKhoan.findUnique({ where: { googleSub: payload.sub } });
    if (!account) {
      const sameEmail = await this.db.taiKhoan.findUnique({ where: { email: address } });
      if (sameEmail) {
        if (sameEmail.vaiTro !== 'CUSTOMER' || sameEmail.trangThai !== 'HOAT_DONG' || !sameEmail.emailXacMinhLuc || sameEmail.googleSub || !googleOwnsAddress) {
          throw new ConflictException('Email đã thuộc tài khoản khác; hãy đăng nhập bằng mật khẩu');
        }
        account = await this.db.taiKhoan.update({ where: { maTaiKhoan: sameEmail.maTaiKhoan }, data: { googleSub: payload.sub } });
      } else {
        account = await this.db.taiKhoan.create({ data: { hoTen: (payload.name || address.split('@')[0]).slice(0, 100), email: address, emailXacMinhLuc: new Date(), googleSub: payload.sub, vaiTro: 'CUSTOMER' } });
      }
    }
    if (account.vaiTro !== 'CUSTOMER') throw new ForbiddenException('Tài khoản này không dùng đăng nhập Google');
    if (account.trangThai !== 'HOAT_DONG') throw new ForbiddenException('Tài khoản đã bị khóa');
    return this.issue(account, response);
  }

  async completeProfile(request: Request, data: Record<string, unknown>) {
    const actor = await this.actor(request, true);
    const hoTen = typeof data.hoTen === 'string' ? data.hoTen.trim() : '';
    if (!hoTen || hoTen.length > 100) throw new BadRequestException('Họ tên không hợp lệ');
    const soDienThoai = phone(data.soDienThoai);
    const ngaySinh = birthDate(data.ngaySinh);
    const address = addressFrom(data);
    try {
      const account = await this.db.taiKhoan.update({ where: { maTaiKhoan: actor.id }, data: { hoTen, soDienThoai, ngaySinh, ...address } });
      return publicProfile(account);
    } catch (error: unknown) {
      if (String(error).includes('P2002')) throw new ConflictException('Số điện thoại đã được sử dụng');
      throw error;
    }
  }

  async startEmailVerification(request: Request, data: Record<string, unknown>, ip: string) {
    const actor = await this.actor(request, true);
    const address = requiredEmail(data.email);
    const own = await this.db.taiKhoan.findUnique({ where: { maTaiKhoan: actor.id } });
    if (own?.email === address && own.emailXacMinhLuc) throw new BadRequestException('Email này đã được xác minh');
    const other = await this.db.taiKhoan.findUnique({ where: { email: address } });
    if (other && other.maTaiKhoan !== actor.id) throw new ConflictException('Email đã được sử dụng');
    return this.startOtp('email', address, { accountId: actor.id }, ip);
  }

  async confirmEmailVerification(request: Request, data: Record<string, unknown>) {
    const actor = await this.actor(request, true);
    const challenge = await this.consumeOtp(data.challengeId, data.code, 'email');
    if (challenge.accountId !== actor.id) throw new ForbiddenException('Mã xác minh không thuộc tài khoản này');
    try {
      const account = await this.db.taiKhoan.update({ where: { maTaiKhoan: actor.id }, data: { email: challenge.email, emailXacMinhLuc: new Date() } });
      return publicProfile(account);
    } catch (error: unknown) {
      if (String(error).includes('P2002')) throw new ConflictException('Email đã được sử dụng');
      throw error;
    }
  }

  async ownProfile(request: Request) {
    const actor = await this.actor(request, true);
    const account = await this.db.taiKhoan.findUniqueOrThrow({ where: { maTaiKhoan: actor.id } });
    return publicProfile(account);
  }

  async startReset(data: Record<string, unknown>, ip: string) {
    const address = requiredEmail(data.email);
    const account = await this.db.taiKhoan.findUnique({ where: { email: address } });
    if (!account || !account.emailXacMinhLuc || account.trangThai !== 'HOAT_DONG') {
      return { challengeId: randomBytes(18).toString('base64url'), expiresIn: OTP_SECONDS };
    }
    return this.startOtp('reset', address, { accountId: account.maTaiKhoan }, ip);
  }

  async confirmReset(data: Record<string, unknown>) {
    const secret = password(data.matKhauMoi);
    const challenge = await this.consumeOtp(data.challengeId, data.code, 'reset');
    if (!challenge.accountId) throw new BadRequestException('Yêu cầu đặt lại không hợp lệ');
    await this.db.$transaction(async (tx) => {
      await tx.taiKhoan.update({ where: { maTaiKhoan: challenge.accountId }, data: { matKhauHash: await hash(secret, 12) } });
      await tx.phienDangNhap.updateMany({ where: { maTaiKhoan: challenge.accountId, thuHoiLuc: null }, data: { thuHoiLuc: new Date() } });
    });
    return { ok: true };
  }

  async refresh(request: Request, response: Response) {
    this.checkOrigin(request);
    const token = this.readCookie(request);
    const session = await this.db.phienDangNhap.findUnique({ where: { refreshTokenHash: this.digest(token) }, include: { taiKhoan: true } });
    if (!session || session.thuHoiLuc || session.hanSuDung <= new Date() || session.taiKhoan.trangThai !== 'HOAT_DONG') {
      this.clearCookie(response);
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    }
    const changed = await this.db.phienDangNhap.updateMany({ where: { maPhien: session.maPhien, thuHoiLuc: null }, data: { thuHoiLuc: new Date() } });
    if (changed.count !== 1) throw new UnauthorizedException('Phiên đăng nhập đã được làm mới');
    return this.issue(session.taiKhoan, response);
  }

  async logout(request: Request, response: Response) {
    this.checkOrigin(request);
    try {
      const token = this.readCookie(request);
      await this.db.phienDangNhap.updateMany({ where: { refreshTokenHash: this.digest(token), thuHoiLuc: null }, data: { thuHoiLuc: new Date() } });
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) throw error;
    }
    this.clearCookie(response);
    return { ok: true };
  }

  async actor(request: Request, allowIncomplete = false): Promise<Actor> {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Cần đăng nhập');
    try {
      const { payload } = await jwtVerify(header.slice(7), this.key());
      const id = Number(payload.sub);
      const sid = payload.sid;
      if (!Number.isSafeInteger(id) || typeof sid !== 'string') throw new Error('Invalid token');
      const session = await this.db.phienDangNhap.findUnique({ where: { maPhien: sid }, include: { taiKhoan: true } });
      if (!session || session.maTaiKhoan !== id || session.thuHoiLuc || session.hanSuDung <= new Date() || session.taiKhoan.trangThai !== 'HOAT_DONG') throw new Error('Invalid session');
      const account = session.taiKhoan;
      const complete = profileComplete(account);
      if (!complete && !allowIncomplete) throw new ForbiddenException('Vui lòng hoàn thiện hồ sơ trước khi tiếp tục');
      return { id, hoTen: account.hoTen, soDienThoai: account.soDienThoai, email: account.email, admin: account.vaiTro === 'ADMIN', profileComplete: complete };
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
    }
  }
}
