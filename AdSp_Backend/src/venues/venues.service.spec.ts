import { describe, expect, it, vi } from 'vitest';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { VenuesService } from './venues.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { Actor } from '../auth/auth.service.js';

const actor: Actor = { id: 7, hoTen: 'Nhân viên A', soDienThoai: '0900000007', email: null, admin: false, profileComplete: true };

describe('Venue access boundaries', () => {
  it('blocks an account that changes the venue ID in an order URL', async () => {
    const findMany = vi.fn();
    const db = { taiKhoanCumSan: { findUnique: vi.fn().mockResolvedValue(null) }, donDat: { findMany } } as unknown as PrismaService;
    const service = new VenuesService(db);
    await expect(service.orders(actor, '99')).rejects.toBeInstanceOf(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('filters orders by the assigned venue and task permission', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const db = {
      taiKhoanCumSan: { findUnique: vi.fn().mockResolvedValue({ hoatDong: true, vaiTroCoSo: 'NHAN_VIEN', quyen: [{ maQuyen: 'DON_XEM' }] }) },
      donDat: { findMany },
    } as unknown as PrismaService;
    const service = new VenuesService(db);
    await service.orders(actor, '3');
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { maCumSan: 3 } }));
  });

  it('rejects reuse of an application key with different content', async () => {
    const create = vi.fn();
    const db = {
      yeuCauDangKyCumSan: {
        findUnique: vi.fn().mockResolvedValue({ maNguoiNop: 7, tenCumSan: 'Cơ sở A', diaChi: 'Địa chỉ cũ', soDienThoai: '0900000007', email: null, moTa: null, viDo: null, kinhDo: null }),
        create,
      },
    } as unknown as PrismaService;
    const service = new VenuesService(db);
    await expect(service.submit(actor, { maYeuCauGui: 'key-1', tenCumSan: 'Cơ sở A', diaChi: 'Địa chỉ mới', soDienThoai: '0900000007' })).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });

  it('returns the original application when coordinates have equivalent decimal precision', async () => {
    const existing = { maNguoiNop: 7, tenCumSan: 'Cơ sở A', diaChi: 'Địa chỉ A', soDienThoai: '0900000007', email: null, moTa: null, viDo: { toString: () => '10.0000000' }, kinhDo: { toString: () => '106.0000000' } };
    const create = vi.fn();
    const db = { yeuCauDangKyCumSan: { findUnique: vi.fn().mockResolvedValue(existing), create } } as unknown as PrismaService;
    const result = await new VenuesService(db).submit(actor, { maYeuCauGui: 'key-1', tenCumSan: 'Cơ sở A', diaChi: 'Địa chỉ A', soDienThoai: '0900000007', viDo: 10, kinhDo: 106 });
    expect(result).toBe(existing);
    expect(create).not.toHaveBeenCalled();
  });

  it('denies a revoked employee on the next request', async () => {
    const findMany = vi.fn();
    const db = { taiKhoanCumSan: { findUnique: vi.fn().mockResolvedValue({ hoatDong: false, vaiTroCoSo: 'NHAN_VIEN', quyen: [{ maQuyen: 'DON_XEM' }] }) }, donDat: { findMany } } as unknown as PrismaService;
    await expect(new VenuesService(db).orders(actor, 3)).rejects.toBeInstanceOf(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('makes approval a single state transition', async () => {
    let status = 'CHO_DUYET';
    const createVenue = vi.fn().mockResolvedValue({ maCumSan: 12 });
    const tx = {
      $queryRaw: vi.fn().mockImplementation(async () => [{ trangThai: status }]),
      yeuCauDangKyCumSan: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ maNguoiNop: 8, tenCumSan: 'Sân A', diaChi: 'Địa chỉ A', soDienThoai: '0900000008', email: null, moTa: null, viDo: null, kinhDo: null }),
        update: vi.fn().mockImplementation(async ({ data }) => { status = data.trangThai; return data; }),
      },
      cumSan: { create: createVenue },
      taiKhoanCumSan: { create: vi.fn() },
    };
    const db = { $transaction: vi.fn().mockImplementation(async (callback) => callback(tx)) } as unknown as PrismaService;
    const service = new VenuesService(db);
    const admin: Actor = { ...actor, admin: true };
    await service.decide(admin, 1, true);
    await expect(service.decide(admin, 1, true)).rejects.toBeInstanceOf(ConflictException);
    expect(createVenue).toHaveBeenCalledTimes(1);
  });
});
