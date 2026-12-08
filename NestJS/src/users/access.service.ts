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
import type {
  AdminUpdateProfileDto,
  DeleteAccountDto,
  UpdateAccountStatusDto,
  UpdateAccessDto,
} from './access.dto.js';

const relations = {
  phanCong: true,
  donDat: true,
  tinNhanGui: true,
  tinNhanNhan: true,
  yeuCauHuyDaGui: true,
  yeuCauHuyDaXuLy: true,
  lichSuDoiDatSan: true,
  hoSoChuSan: true,
  hoSoDaDuyet: true,
  anhDaTai: true,
} as const;
const accountInclude = {
  phanCong: { include: { cumSan: { select: { tenCumSan: true } } } },
  _count: { select: relations },
} as const;
type Account = Prisma.TaiKhoanGetPayload<{ include: typeof accountInclude }>;
const relatedLabels: Record<keyof Account['_count'], string> = {
  phanCong: 'phân công cụm sân',
  donDat: 'đơn đặt',
  tinNhanGui: 'tin nhắn đã gửi',
  tinNhanNhan: 'tin nhắn đã nhận',
  yeuCauHuyDaGui: 'yêu cầu hủy đã gửi',
  yeuCauHuyDaXuLy: 'yêu cầu hủy đã xử lý',
  lichSuDoiDatSan: 'lịch sử đổi sân',
  hoSoChuSan: 'hồ sơ đăng ký chủ sân',
  hoSoDaDuyet: 'hồ sơ đã xét duyệt',
  anhDaTai: 'ảnh đã tải',
};
const linkedData = (account: Account) =>
  (Object.keys(relatedLabels) as (keyof Account['_count'])[])
    .map((key) => ({ name: relatedLabels[key], count: account._count[key] }))
    .filter((row) => row.count > 0);
const accountView = (account: Account) => ({
  id: account.maTaiKhoan,
  name: account.hoTen,
  email: account.email,
  phone: account.soDienThoai,
  role: account.vaiTro,
  emailVerified: Boolean(account.ngayXacThucEmail),
  hasPassword: Boolean(account.matKhauHash),
  googleLinked: Boolean(account.googleId),
  blocked: account.biKhoa,
  blockReason: account.lyDoKhoa,
  blockedAt: account.ngayKhoa?.toISOString() ?? null,
  version: account.phienBanQuanLy,
  venueIds: account.phanCong.map((row) => row.maCumSan),
  venues: account.phanCong.map((row) => ({
    id: row.maCumSan,
    name: row.cumSan.tenCumSan,
  })),
  relatedData: linkedData(account),
});

@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly venues: VenuesService,
  ) {}

  async managedVenues(actor: AuthUser) {
    const includeManagers =
      actor.role === VaiTro.ADMIN || actor.role === VaiTro.OWNER;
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
        phanCong: {
          select: {
            taiKhoan: {
              select: {
                maTaiKhoan: true,
                hoTen: true,
                email: true,
                soDienThoai: true,
                vaiTro: true,
                biKhoa: true,
              },
            },
          },
        },
      },
    });
    return {
      items: venues.map((venue) => {
        const managers = includeManagers
          ? venue.phanCong
              .map((row) => ({
                id: row.taiKhoan.maTaiKhoan,
                name: row.taiKhoan.hoTen,
                email: row.taiKhoan.email,
                phone: row.taiKhoan.soDienThoai,
                role: row.taiKhoan.vaiTro,
                blocked: row.taiKhoan.biKhoa,
              }))
              .sort((a, b) =>
                a.role === b.role
                  ? a.name.localeCompare(b.name, 'vi')
                  : a.role === VaiTro.OWNER
                    ? -1
                    : 1,
              )
          : undefined;
        return {
          id: venue.maCumSan,
          name: venue.tenCumSan,
          address: venue.diaChi,
          published: venue.congKhai,
          courtCount: venue.danhSachSan.length,
          activeCourtCount: venue.danhSachSan.filter(
            (court) => court.trangThai === 'ACTIVE',
          ).length,
          ...(managers ? { managers } : {}),
        };
      }),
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
    const detail = await this.venues.detail(id, true);
    if (actor.role !== VaiTro.ADMIN && actor.role !== VaiTro.OWNER) {
      return detail;
    }
    const assignments = await this.prisma.taiKhoanCumSan.findMany({
      where: { maCumSan: id },
      include: {
        taiKhoan: {
          select: {
            maTaiKhoan: true,
            hoTen: true,
            email: true,
            soDienThoai: true,
            vaiTro: true,
            biKhoa: true,
          },
        },
      },
    });
    const managers = assignments
      .map((row) => ({
        id: row.taiKhoan.maTaiKhoan,
        name: row.taiKhoan.hoTen,
        email: row.taiKhoan.email,
        phone: row.taiKhoan.soDienThoai,
        role: row.taiKhoan.vaiTro,
        blocked: row.taiKhoan.biKhoa,
      }))
      .sort((a, b) =>
        a.role === b.role
          ? a.name.localeCompare(b.name, 'vi')
          : a.role === VaiTro.OWNER
            ? -1
            : 1,
      );
    return { ...detail, managers };
  }

  async users(
    query: string,
    page: number,
    pageSize: number,
    status: unknown = 'all',
    role: unknown = '',
  ) {
    if (
      typeof status !== 'string' ||
      !['all', 'active', 'blocked'].includes(status)
    )
      throw new BadRequestException('Trạng thái tài khoản không hợp lệ.');
    if (
      typeof role !== 'string' ||
      (role !== '' && !Object.values(VaiTro).includes(role as VaiTro))
    )
      throw new BadRequestException('Vai trò không hợp lệ.');
    const search = query
      ? {
          OR: [
            { hoTen: { contains: query } },
            { email: { contains: query } },
            { soDienThoai: { contains: query } },
          ],
        }
      : {};
    const where: Prisma.TaiKhoanWhereInput = {
      ...search,
      ...(status === 'all' ? {} : { biKhoa: status === 'blocked' }),
      ...(role ? { vaiTro: role as VaiTro } : {}),
    };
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
          biKhoa: true,
          phienBanQuanLy: true,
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
        blocked: user.biKhoa,
        version: user.phienBanQuanLy,
        venueIds: user.phanCong.map((item) => item.maCumSan),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async detail(id: number, actor: AuthUser) {
    const account = await this.prisma.taiKhoan.findUnique({
      where: { maTaiKhoan: id },
      include: accountInclude,
    });
    if (!account) throw new NotFoundException('Không tìm thấy tài khoản.');
    const detail = accountView(account);
    return {
      ...detail,
      canDelete: id !== actor.id && detail.relatedData.length === 0,
    };
  }

  private async mutation<T>(
    id: number,
    actor: AuthUser,
    version: number | undefined,
    change: (tx: Prisma.TransactionClient, target: Account) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            // All admin changes share this lock, protecting the last admin and last owner under races.
            await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan FORCE INDEX (tai_khoan_vaiTro_biKhoa_idx) WHERE vaiTro = 'ADMIN' ORDER BY maTaiKhoan FOR UPDATE`;
            const administrator = await tx.taiKhoan.findUnique({
              where: { maTaiKhoan: actor.id },
            });
            if (
              administrator?.vaiTro !== VaiTro.ADMIN ||
              administrator.biKhoa ||
              !administrator.ngayXacThucEmail
            )
              throw new ForbiddenException(
                'Quyền quản trị của bạn đã thay đổi. Vui lòng đăng nhập lại.',
              );
            await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan WHERE maTaiKhoan = ${id} FOR UPDATE`;
            const target = await tx.taiKhoan.findUnique({
              where: { maTaiKhoan: id },
              include: accountInclude,
            });
            if (!target)
              throw new NotFoundException('Không tìm thấy tài khoản.');
            if (version !== undefined && version !== target.phienBanQuanLy)
              throw new ConflictException(
                'Tài khoản vừa thay đổi. Vui lòng tải lại thông tin trước khi thao tác.',
              );
            return change(tx, target);
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034') continue;
          if (error.code === 'P2002')
            throw new ConflictException(
              'Số điện thoại đã được tài khoản khác sử dụng.',
            );
          if (error.code === 'P2003')
            throw new ConflictException(
              'Tài khoản đã có dữ liệu liên quan, không thể xóa. Hãy dùng chức năng khóa tài khoản.',
            );
        }
        throw error;
      }
    }
    throw new ConflictException(
      'Có thay đổi đồng thời. Vui lòng tải lại và thử lại.',
    );
  }

  private async protectAdmin(
    tx: Prisma.TransactionClient,
    target: Account,
    nextRole: VaiTro,
    nextBlocked: boolean,
  ) {
    if (
      target.vaiTro === 'ADMIN' &&
      !target.biKhoa &&
      (nextRole !== 'ADMIN' || nextBlocked) &&
      (await tx.taiKhoan.count({
        where: {
          vaiTro: 'ADMIN',
          biKhoa: false,
          ngayXacThucEmail: { not: null },
          maTaiKhoan: { not: target.maTaiKhoan },
        },
      })) === 0
    )
      throw new ConflictException(
        'Không thể vô hiệu hóa quản trị viên hoạt động cuối cùng.',
      );
  }

  private async protectOwners(
    tx: Prisma.TransactionClient,
    target: Account,
    retained: number[],
  ) {
    if (target.vaiTro !== 'OWNER') return;
    for (const assignment of target.phanCong.filter(
      (row) => !retained.includes(row.maCumSan),
    )) {
      const alternative = await tx.taiKhoanCumSan.count({
        where: {
          maCumSan: assignment.maCumSan,
          maTaiKhoan: { not: target.maTaiKhoan },
          taiKhoan: {
            vaiTro: 'OWNER',
            biKhoa: false,
            ngayXacThucEmail: { not: null },
          },
        },
      });
      if (!alternative)
        throw new ConflictException(
          `Cụm ${assignment.cumSan.tenCumSan} cần ít nhất một OWNER khác đang hoạt động. Hãy phân công người thay thế trước.`,
        );
    }
  }

  updateProfile(id: number, dto: AdminUpdateProfileDto, actor: AuthUser) {
    return this.mutation(id, actor, dto.version, async (tx) => {
      await tx.taiKhoan.update({
        where: { maTaiKhoan: id },
        data: {
          hoTen: dto.name,
          soDienThoai: dto.phone,
          phienBanQuanLy: { increment: 1 },
          phienBanXacThuc: { increment: 1 },
        },
      });
      return {
        message: 'Đã sửa thông tin. Tài khoản được sửa cần đăng nhập lại.',
      };
    });
  }

  updateStatus(id: number, dto: UpdateAccountStatusDto, actor: AuthUser) {
    return this.mutation(id, actor, dto.version, async (tx, target) => {
      if (id === actor.id && dto.blocked)
        throw new ConflictException(
          'Bạn không thể tự khóa tài khoản đang đăng nhập.',
        );
      await this.protectAdmin(tx, target, target.vaiTro, dto.blocked);
      if (dto.blocked) await this.protectOwners(tx, target, []);
      await tx.taiKhoan.update({
        where: { maTaiKhoan: id },
        data: {
          biKhoa: dto.blocked,
          lyDoKhoa: dto.blocked ? dto.reason : null,
          ngayKhoa: dto.blocked ? new Date() : null,
          phienBanQuanLy: { increment: 1 },
          phienBanXacThuc: { increment: 1 },
        },
      });
      return {
        message: dto.blocked
          ? 'Đã khóa tài khoản và thu hồi phiên đăng nhập.'
          : 'Đã mở khóa. Người dùng cần đăng nhập lại.',
      };
    });
  }

  remove(id: number, dto: DeleteAccountDto, actor: AuthUser) {
    return this.mutation(id, actor, dto.version, async (tx, target) => {
      if (id === actor.id)
        throw new ConflictException(
          'Bạn không thể tự xóa tài khoản đang đăng nhập.',
        );
      if (dto.confirmationEmail !== target.email)
        throw new BadRequestException(
          'Email xác nhận chưa khớp với tài khoản cần xóa.',
        );
      await this.protectAdmin(tx, target, VaiTro.CUSTOMER, true);
      if (linkedData(target).length)
        throw new ConflictException(
          'Tài khoản có phân công hoặc dữ liệu lịch sử. Không thể xóa; hãy khóa tài khoản để giữ dữ liệu.',
        );
      await tx.taiKhoan.delete({ where: { maTaiKhoan: id } });
      return { message: 'Đã xóa tài khoản chưa có dữ liệu liên quan.' };
    });
  }

  async update(id: number, dto: UpdateAccessDto, actor: AuthUser) {
    if (
      [VaiTro.CUSTOMER, VaiTro.ADMIN].some((role) => role === dto.role) &&
      dto.venueIds.length
    )
      throw new BadRequestException(
        'Chỉ STAFF và OWNER cần phân công cụm sân.',
      );
    return this.mutation(id, actor, dto.version, async (tx, target) => {
      await this.protectAdmin(tx, target, dto.role, target.biKhoa);
      await this.protectOwners(
        tx,
        target,
        dto.role === 'OWNER' && !target.biKhoa ? dto.venueIds : [],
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
        data: {
          vaiTro: dto.role,
          phienBanXacThuc: { increment: 1 },
          phienBanQuanLy: { increment: 1 },
        },
      });
      await tx.taiKhoanCumSan.deleteMany({ where: { maTaiKhoan: id } });
      if (dto.venueIds.length)
        await tx.taiKhoanCumSan.createMany({
          data: dto.venueIds.map((maCumSan) => ({
            maTaiKhoan: id,
            maCumSan,
          })),
        });
      return {
        message: 'Đã cập nhật quyền và phân công. Tài khoản cần đăng nhập lại.',
      };
    });
  }
}
