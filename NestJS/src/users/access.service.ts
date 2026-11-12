import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VaiTro } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { VenuesService } from '../venues/venues.service.js';
import type { UpdateAccessDto } from './access.dto.js';

@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly venues: VenuesService,
  ) {}

  async managedVenues(actor: AuthUser) {
    const venues = await this.prisma.cumSan.findMany({
      where:
        actor.role === VaiTro.ADMIN
          ? {}
          : { phanCong: { some: { maTaiKhoan: actor.id } } },
      orderBy: { maCumSan: 'asc' },
      select: {
        maCumSan: true,
        tenCumSan: true,
        diaChi: true,
        congKhai: true,
        danhSachSan: { select: { trangThai: true } },
      },
    });
    return {
      items: venues.map((venue) => ({
        id: venue.maCumSan,
        name: venue.tenCumSan,
        address: venue.diaChi,
        published: venue.congKhai,
        courtCount: venue.danhSachSan.length,
        activeCourtCount: venue.danhSachSan.filter(
          (court) => court.trangThai === 'ACTIVE',
        ).length,
      })),
    };
  }

  async managedVenue(id: number, actor: AuthUser) {
    if (actor.role !== VaiTro.ADMIN) {
      const assignment = await this.prisma.taiKhoanCumSan.findUnique({
        where: { maTaiKhoan_maCumSan: { maTaiKhoan: actor.id, maCumSan: id } },
      });
      if (!assignment)
        throw new ForbiddenException(
          'Bạn chưa được phân công vào cụm sân này.',
        );
    }
    return this.venues.detail(id, true);
  }

  async users(query: string, page: number, pageSize: number) {
    const where = query
      ? {
          OR: [
            { hoTen: { contains: query } },
            { email: { contains: query } },
            { soDienThoai: { contains: query } },
          ],
        }
      : {};
    const [total, users] = await this.prisma.$transaction([
      this.prisma.taiKhoan.count({ where }),
      this.prisma.taiKhoan.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { maTaiKhoan: 'asc' },
        select: {
          maTaiKhoan: true,
          hoTen: true,
          email: true,
          soDienThoai: true,
          vaiTro: true,
          ngayXacThucEmail: true,
          phanCong: { select: { maCumSan: true } },
        },
      }),
    ]);
    return {
      items: users.map((user) => ({
        id: user.maTaiKhoan,
        name: user.hoTen,
        email: user.email,
        phone: user.soDienThoai,
        role: user.vaiTro,
        emailVerified: Boolean(user.ngayXacThucEmail),
        venueIds: user.phanCong.map((item) => item.maCumSan),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async update(id: number, dto: UpdateAccessDto, actor: AuthUser) {
    if (
      [VaiTro.CUSTOMER, VaiTro.ADMIN].some((role) => role === dto.role) &&
      dto.venueIds.length
    )
      throw new BadRequestException(
        'Chỉ STAFF và OWNER cần phân công cụm sân.',
      );
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.prisma.$transaction(
          async (tx) => {
            const administrator = await tx.taiKhoan.findUnique({
              where: { maTaiKhoan: actor.id },
              select: { vaiTro: true },
            });
            if (administrator?.vaiTro !== VaiTro.ADMIN)
              throw new ForbiddenException(
                'Quyền quản trị của bạn đã thay đổi.',
              );
            const target = await tx.taiKhoan.findUnique({
              where: { maTaiKhoan: id },
              select: { vaiTro: true },
            });
            if (!target)
              throw new NotFoundException('Không tìm thấy tài khoản.');
            if (
              target.vaiTro === VaiTro.ADMIN &&
              dto.role !== VaiTro.ADMIN &&
              (await tx.taiKhoan.count({ where: { vaiTro: VaiTro.ADMIN } })) <=
                1
            )
              throw new ConflictException(
                'Không thể hạ quyền quản trị viên cuối cùng.',
              );
            if (
              dto.venueIds.length &&
              (await tx.cumSan.count({
                where: { maCumSan: { in: dto.venueIds } },
              })) !== dto.venueIds.length
            )
              throw new BadRequestException('Có cụm sân không tồn tại.');
            await tx.taiKhoan.update({
              where: { maTaiKhoan: id },
              data: { vaiTro: dto.role, phienBanXacThuc: { increment: 1 } },
            });
            await tx.taiKhoanCumSan.deleteMany({ where: { maTaiKhoan: id } });
            if (dto.venueIds.length)
              await tx.taiKhoanCumSan.createMany({
                data: dto.venueIds.map((maCumSan) => ({
                  maTaiKhoan: id,
                  maCumSan,
                })),
              });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        return {
          message:
            'Đã cập nhật quyền và phân công. Tài khoản cần đăng nhập lại.',
        };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        )
          continue;
        throw error;
      }
    }
    throw new ConflictException('Có thay đổi đồng thời. Vui lòng thử lại.');
  }
}
