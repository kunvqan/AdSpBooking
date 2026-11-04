import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { divisions } from '../locations/divisions.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RedisService } from '../redis/redis.service.js';

const province = divisions[0];
const ward = province.wards[0];
const base = {
  hoTen: 'Khách Thử', soDienThoai: '0901234567', email: 'test@example.test', matKhau: 'StrongPass123!',
  ngaySinh: '2000-02-29', maTinh: province.code, maXa: ward.code, diaChiChiTiet: '12 Nguyễn Huệ',
};

function setup() {
  const values = new Map<string, string>();
  const redis = {
    limit: vi.fn().mockResolvedValue(true),
    put: vi.fn(async (key: string, value: string) => { values.set(key, value); }),
    read: vi.fn(async (key: string) => values.get(key) ?? null),
    remove: vi.fn(async (key: string) => { values.delete(key); }),
    take: vi.fn(async (key: string) => { const value = values.get(key); values.delete(key); return value; }),
  } as unknown as RedisService;
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    ...data, maTaiKhoan: 51, emailXacMinhLuc: data.emailXacMinhLuc as Date, vaiTro: data.vaiTro as string,
  }));
  const findUnique = vi.fn().mockResolvedValue(null);
  const update = vi.fn();
  const db = {
    taiKhoan: { findFirst: vi.fn().mockResolvedValue(null), findUnique, create, update },
    phienDangNhap: { create: vi.fn().mockResolvedValue({ maPhien: 'test-session' }) },
  } as unknown as PrismaService;
  const config = {
    get: (key: string) => key === 'EMAIL_MODE' ? 'development' : key === 'NODE_ENV' ? 'test' : undefined,
    getOrThrow: () => 'a'.repeat(48),
  } as unknown as ConfigService;
  const service = new AuthService(db, config, redis);
  return { service, create, findUnique, update, response: { cookie: vi.fn() } as unknown as Response };
}

describe('complete customer registration', () => {
  it('stores the complete profile only after a valid one-time email code', async () => {
    const { service, create, response } = setup();
    const started = await service.startRegistration(base, '127.0.0.1');
    expect(create).not.toHaveBeenCalled();
    const wrongCode = started.devCode === '000000' ? '111111' : '000000';
    await expect(service.confirmRegistration({ challengeId: started.challengeId, code: wrongCode }, response)).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
    const result = await service.confirmRegistration({ challengeId: started.challengeId, code: started.devCode }, response);
    expect(result.user.profileComplete).toBe(true);
    expect(result.user.ngaySinh).toBe('2000-02-29');
    expect(result.user.maXa).toBe(ward.code);
    await expect(service.confirmRegistration({ challengeId: started.challengeId, code: started.devCode }, response)).rejects.toThrow();
  });

  it('rejects an address whose ward is not in the selected province before sending OTP', async () => {
    const { service, create } = setup();
    await expect(service.startRegistration({ ...base, maXa: 'invalid' }, '127.0.0.1')).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
});

describe('email verification for an existing account', () => {
  it('allows an Admin without email to verify one through the profile flow', async () => {
    const { service, findUnique, update } = setup();
    vi.spyOn(service, 'actor').mockResolvedValue({ id: 8, hoTen: 'Admin', soDienThoai: '0900000008', email: null, admin: true, profileComplete: false });
    const account = { maTaiKhoan: 8, hoTen: 'Admin', soDienThoai: '0900000008', email: null, emailXacMinhLuc: null, vaiTro: 'ADMIN', ngaySinh: new Date('2000-02-29'), maTinh: province.code, tenTinh: province.name, maXa: ward.code, tenXa: ward.name, diaChiChiTiet: '12 Nguyễn Huệ' };
    findUnique.mockResolvedValue(account);
    update.mockResolvedValue({ ...account, email: 'admin@example.test', emailXacMinhLuc: new Date() });
    const started = await service.startEmailVerification({} as never, { email: 'admin@example.test' }, '127.0.0.1');
    const result = await service.confirmEmailVerification({} as never, { challengeId: started.challengeId, code: started.devCode });
    expect(result.admin).toBe(true);
    expect(result.profileComplete).toBe(true);
    expect(result.email).toBe('admin@example.test');
  });
});
