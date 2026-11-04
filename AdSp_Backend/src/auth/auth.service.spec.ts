import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import type { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RedisService } from '../redis/redis.service.js';

const clientId = 'client.apps.googleusercontent.com';
const existing = {
  maTaiKhoan: 9,
  hoTen: 'Khách đã đăng ký',
  soDienThoai: '0901234567',
  email: 'player@gmail.com',
  emailXacMinhLuc: new Date(),
  googleSub: null,
  vaiTro: 'CUSTOMER',
  trangThai: 'HOAT_DONG',
};

function setup(payload: Record<string, unknown>, account: typeof existing | null) {
  vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => payload } as never);
  const findUnique = vi.fn().mockImplementation(({ where }: { where: { googleSub?: string; email?: string } }) => Promise.resolve(where.googleSub ? null : account));
  const update = vi.fn().mockImplementation(async () => ({ ...account, googleSub: payload.sub }));
  const create = vi.fn().mockImplementation(async () => ({ ...existing, maTaiKhoan: 10, email: payload.email, soDienThoai: null, googleSub: payload.sub }));
  const db = { taiKhoan: { findUnique, update, create }, phienDangNhap: { create: vi.fn().mockResolvedValue({ maPhien: 'session-test' }) } } as unknown as PrismaService;
  const config = { get: (name: string) => name === 'GOOGLE_CLIENT_ID' ? clientId : undefined, getOrThrow: () => 'a'.repeat(32) } as unknown as ConfigService;
  const service = new AuthService(db, config, {} as RedisService);
  return { service, update, create, response: { cookie: vi.fn() } as unknown as Response };
}

afterEach(() => vi.restoreAllMocks());

describe('Google account boundaries', () => {
  it('requires a phone after creating a new Google customer', async () => {
    const { service, create, response } = setup({ sub: 'google-new', email: 'new@gmail.com', email_verified: true, name: 'Khách Google' }, null);
    const result = await service.google({ credential: 'signed-id-token' }, response);
    expect(create).toHaveBeenCalledOnce();
    expect(result.user.profileComplete).toBe(false);
  });

  it('links a verified Gmail address to its existing customer account', async () => {
    const { service, update, response } = setup({ sub: 'google-existing', email: 'player@gmail.com', email_verified: true }, existing);
    const result = await service.google({ credential: 'signed-id-token' }, response);
    expect(update).toHaveBeenCalledOnce();
    expect(result.user.id).toBe(existing.maTaiKhoan);
  });

  it('does not link a third-party address solely from Google email_verified', async () => {
    const account = { ...existing, email: 'player@example.test' };
    const { service, update, response } = setup({ sub: 'google-old-mail', email: account.email, email_verified: true }, account);
    await expect(service.google({ credential: 'signed-id-token' }, response)).rejects.toBeInstanceOf(ConflictException);
    expect(update).not.toHaveBeenCalled();
  });

  it('does not grant an Admin account access through self-service Google linking', async () => {
    const admin = { ...existing, vaiTro: 'ADMIN' };
    const { service, update, response } = setup({ sub: 'google-admin', email: admin.email, email_verified: true }, admin);
    await expect(service.google({ credential: 'signed-id-token' }, response)).rejects.toBeInstanceOf(ConflictException);
    expect(update).not.toHaveBeenCalled();
  });
});
