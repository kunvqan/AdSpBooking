import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type HoSoChuSan } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import type {
  OwnerApplicationDto,
  ReviewOwnerApplicationDto,
  UpdateVenueProfileDto,
  UpdateOwnerApplicationDto,
} from './court-management.dto.js';
import { AvailabilityGateway } from '../realtime/realtime.module.js';

const applicationInclude = {
  anh: { orderBy: { maAnh: 'asc' as const } },
  nguoiGui: { select: { hoTen: true, email: true } },
  nguoiDuyet: { select: { hoTen: true } },
};
type Application = Prisma.HoSoChuSanGetPayload<{
  include: typeof applicationInclude;
}>;
const applicationView = (row: Application) => ({
  id: row.maHoSo,
  version: row.phienBan,
  applicantId: row.maNguoiGui,
  applicantName: row.nguoiGui.hoTen,
  applicantEmail: row.nguoiGui.email,
  name: row.tenCumSan,
  address: row.diaChi,
  phone: row.soDienThoaiLienHe,
  longitude: row.kinhDo?.toNumber() ?? null,
  latitude: row.viDo?.toNumber() ?? null,
  status: row.trangThai,
  note: row.lyDoXuLy,
  reviewerName: row.nguoiDuyet?.hoTen ?? null,
  venueId: row.maCumSan,
  createdAt: row.ngayTao.toISOString(),
  reviewedAt: row.ngayXuLy?.toISOString() ?? null,
  images: row.anh.map((image) => ({ id: image.maAnh, url: image.duongDan })),
});
const profileData = (dto: OwnerApplicationDto | UpdateVenueProfileDto) => ({
  tenCumSan: dto.name,
  diaChi: dto.address,
  soDienThoaiLienHe: dto.phone,
});
const locationData = (
  dto: OwnerApplicationDto | UpdateVenueProfileDto,
  previous?: {
    diaChi: string;
    kinhDo: Prisma.Decimal | null;
    viDo: Prisma.Decimal | null;
  },
) => {
  const longitude = dto.longitude,
    latitude = dto.latitude;
  if (longitude === undefined && latitude === undefined)
    return previous?.diaChi === dto.address
      ? { kinhDo: previous.kinhDo, viDo: previous.viDo }
      : { kinhDo: null, viDo: null };
  if (longitude === null && latitude === null)
    return { kinhDo: null, viDo: null };
  if (typeof longitude !== 'number' || typeof latitude !== 'number')
    throw new BadRequestException(
      'Vui lòng chọn đủ vị trí trên bản đồ hoặc bỏ cả hai tọa độ.',
    );
  return { kinhDo: longitude, viDo: latitude };
};

@Injectable()
export class OwnerApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: AvailabilityGateway,
  ) {}

  private async attachImages(
    tx: Prisma.TransactionClient,
    ids: number[],
    userId: number,
    applicationId?: number,
    venueId?: number,
  ) {
    const images = await tx.anhCumSan.findMany({
      where: {
        maAnh: { in: ids },
        ...(venueId === undefined
          ? { maNguoiTai: userId, maCumSan: null }
          : {
              OR: [
                { maCumSan: venueId },
                { maNguoiTai: userId, maCumSan: null, maHoSo: null },
              ],
            }),
      },
    });
    if (
      images.length !== ids.length ||
      images.some(
        (image) =>
          venueId === undefined &&
          image.maHoSo !== null &&
          image.maHoSo !== applicationId,
      )
    )
      throw new BadRequestException(
        'Ảnh không hợp lệ hoặc không thuộc hồ sơ của bạn.',
      );
    if (venueId !== undefined) {
      await tx.anhCumSan.updateMany({
        where: { maCumSan: venueId, maAnh: { notIn: ids } },
        data: { maCumSan: null },
      });
      await tx.anhCumSan.updateMany({
        where: { maAnh: { in: ids } },
        data: { maCumSan: venueId },
      });
    } else {
      await tx.anhCumSan.updateMany({
        where: { maHoSo: applicationId, maAnh: { notIn: ids } },
        data: { maHoSo: null },
      });
      await tx.anhCumSan.updateMany({
        where: { maAnh: { in: ids } },
        data: { maHoSo: applicationId },
      });
    }
  }

  async list(userId: number | null, page: number, status?: string) {
    if (
      status &&
      ![
        'PENDING',
        'NEEDS_CHANGES',
        'REJECTED',
        'APPROVED',
        'CANCELLED',
      ].includes(status)
    )
      throw new BadRequestException('Trạng thái hồ sơ không hợp lệ.');
    const where: Prisma.HoSoChuSanWhereInput = {
      ...(userId === null ? {} : { maNguoiGui: userId }),
      ...(status ? { trangThai: status as HoSoChuSan['trangThai'] } : {}),
    };
    const [total, rows, active] = await this.prisma.$transaction([
      this.prisma.hoSoChuSan.count({ where }),
      this.prisma.hoSoChuSan.findMany({
        where,
        include: applicationInclude,
        orderBy: { maHoSo: 'desc' },
        skip: (page - 1) * 10,
        take: 10,
      }),
      this.prisma.hoSoChuSan.findFirst({
        where: { nguoiDangCho: userId ?? -1 },
        include: applicationInclude,
      }),
    ]);
    return {
      items: rows.map(applicationView),
      total,
      page,
      totalPages: Math.ceil(total / 10),
      activeApplication: active ? applicationView(active) : null,
    };
  }

  async submit(
    userId: number,
    dto: OwnerApplicationDto | UpdateOwnerApplicationDto,
    id?: number,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan WHERE maTaiKhoan = ${userId} FOR UPDATE`;
        const user = await tx.taiKhoan.findUniqueOrThrow({
          where: { maTaiKhoan: userId },
        });
        if (user.biKhoa) throw new ForbiddenException('Tài khoản đã bị khóa.');
        if (!['CUSTOMER', 'OWNER'].includes(user.vaiTro))
          throw new ForbiddenException(
            'Chỉ khách hàng hoặc chủ sân được gửi hồ sơ.',
          );
        const existing = id
          ? await tx.hoSoChuSan.findFirst({
              where: { maHoSo: id, maNguoiGui: userId },
            })
          : null;
        if (id && !existing)
          throw new NotFoundException('Không tìm thấy hồ sơ của bạn.');
        if (
          existing &&
          !['PENDING', 'NEEDS_CHANGES', 'REJECTED'].includes(existing.trangThai)
        )
          throw new ConflictException(
            'Hồ sơ đã được duyệt hoặc đã hủy, không thể sửa. Hãy tải lại danh sách.',
          );
        if (
          existing &&
          (!('version' in dto) || existing.phienBan !== dto.version)
        )
          throw new ConflictException(
            'Hồ sơ đã thay đổi. Vui lòng tải lại và kiểm tra thông tin trước khi gửi.',
          );
        const data = {
          ...profileData(dto),
          ...locationData(dto, existing ?? undefined),
          nguoiDangCho: userId,
          trangThai: 'PENDING' as const,
          lyDoXuLy: null,
          maNguoiDuyet: null,
          ngayXuLy: null,
        };
        const row = existing
          ? await tx.hoSoChuSan.update({
              where: { maHoSo: id },
              data: { ...data, phienBan: { increment: 1 } },
            })
          : await tx.hoSoChuSan.create({
              data: { ...data, maNguoiGui: userId },
            });
        await this.attachImages(tx, dto.imageIds, userId, row.maHoSo);
        return applicationView(
          await tx.hoSoChuSan.findUniqueOrThrow({
            where: { maHoSo: row.maHoSo },
            include: applicationInclude,
          }),
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Bạn đã có hồ sơ đang chờ. Hãy hoàn tất hồ sơ đó trước.',
        );
      throw error;
    }
  }

  async cancel(id: number, userId: number, version: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan WHERE maTaiKhoan = ${userId} FOR UPDATE`;
      const row = await tx.hoSoChuSan.findFirst({
        where: { maHoSo: id, maNguoiGui: userId },
      });
      if (!row) throw new NotFoundException('Không tìm thấy hồ sơ của bạn.');
      if (row.trangThai === 'CANCELLED' && row.phienBan === version + 1)
        return { message: 'Hồ sơ đã được hủy.' };
      if (row.trangThai === 'APPROVED' || row.trangThai === 'CANCELLED')
        throw new ConflictException(
          'Hồ sơ đã duyệt hoặc đã hủy. Vui lòng tải lại danh sách.',
        );
      if (row.phienBan !== version)
        throw new ConflictException(
          'Hồ sơ đã thay đổi. Vui lòng tải lại trước khi hủy.',
        );
      await tx.hoSoChuSan.update({
        where: { maHoSo: id },
        data: {
          trangThai: 'CANCELLED',
          nguoiDangCho: null,
          phienBan: { increment: 1 },
        },
      });
      return { message: 'Đã hủy hồ sơ đăng ký và giữ lại trong lịch sử.' };
    });
  }

  async review(id: number, reviewerId: number, dto: ReviewOwnerApplicationDto) {
    if (dto.decision !== 'APPROVED' && !dto.note)
      throw new BadRequestException(
        'Cần ghi rõ lý do từ chối hoặc yêu cầu bổ sung.',
      );
    const source = await this.prisma.hoSoChuSan.findUnique({
      where: { maHoSo: id },
    });
    if (!source) throw new NotFoundException('Không tìm thấy hồ sơ.');
    return this.prisma.$transaction(
      async (tx) => {
        // Use the same lock order as account management before locking the applicant.
        await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan FORCE INDEX (tai_khoan_vaiTro_biKhoa_idx) WHERE vaiTro = 'ADMIN' ORDER BY maTaiKhoan FOR UPDATE`;
        const reviewer = await tx.taiKhoan.findUnique({
          where: { maTaiKhoan: reviewerId },
        });
        if (
          reviewer?.vaiTro !== 'ADMIN' ||
          reviewer.biKhoa ||
          !reviewer.ngayXacThucEmail
        )
          throw new ForbiddenException(
            'Quyền xét duyệt đã thay đổi. Vui lòng đăng nhập lại.',
          );
        await tx.$queryRaw`SELECT maTaiKhoan FROM tai_khoan WHERE maTaiKhoan = ${source.maNguoiGui} FOR UPDATE`;
        const row = await tx.hoSoChuSan.findUniqueOrThrow({
          where: { maHoSo: id },
          include: applicationInclude,
        });
        if (
          row.trangThai === 'APPROVED' &&
          dto.decision === 'APPROVED' &&
          row.phienBan === dto.version + 1
        )
          return applicationView(row);
        if (row.phienBan !== dto.version)
          throw new ConflictException(
            'Hồ sơ đã thay đổi. Vui lòng tải lại và xem thông tin mới trước khi duyệt.',
          );
        if (row.trangThai !== 'PENDING')
          throw new ConflictException(
            'Hồ sơ đã được xử lý hoặc cần được người đăng ký gửi lại.',
          );
        let venueId: number | undefined;
        if (dto.decision === 'APPROVED') {
          const user = await tx.taiKhoan.findUniqueOrThrow({
            where: { maTaiKhoan: row.maNguoiGui },
          });
          if (user.biKhoa)
            throw new ConflictException(
              'Người đăng ký đang bị khóa. Không thể duyệt tạo cụm sân.',
            );
          if (!['CUSTOMER', 'OWNER'].includes(user.vaiTro))
            throw new ConflictException('Vai trò người đăng ký đã thay đổi.');
          if (!row.anh.length)
            throw new BadRequestException('Hồ sơ cần ít nhất một ảnh cơ sở.');
          if (
            await tx.cumSan.findFirst({
              where: { tenCumSan: row.tenCumSan, diaChi: row.diaChi },
            })
          )
            throw new ConflictException(
              'Đã có cụm sân cùng tên và địa chỉ. Hãy kiểm tra trước khi duyệt.',
            );
          const venue = await tx.cumSan.create({
            data: {
              tenCumSan: row.tenCumSan,
              diaChi: row.diaChi,
              soDienThoaiLienHe: row.soDienThoaiLienHe,
              kinhDo: row.kinhDo,
              viDo: row.viDo,
              congKhai: false,
              phanCong: { create: { maTaiKhoan: row.maNguoiGui } },
            },
          });
          venueId = venue.maCumSan;
          await tx.anhCumSan.updateMany({
            where: { maHoSo: id },
            data: { maCumSan: venueId },
          });
          await tx.taiKhoan.update({
            where: { maTaiKhoan: user.maTaiKhoan },
            data: {
              phienBanQuanLy: { increment: 1 },
              ...(user.vaiTro === 'CUSTOMER'
                ? { vaiTro: 'OWNER', phienBanXacThuc: { increment: 1 } }
                : {}),
            },
          });
        }
        const updated = await tx.hoSoChuSan.update({
          where: { maHoSo: id },
          data: {
            trangThai: dto.decision,
            phienBan: { increment: 1 },
            maNguoiDuyet: reviewerId,
            lyDoXuLy: dto.note ?? null,
            ngayXuLy: new Date(),
            nguoiDangCho:
              dto.decision === 'NEEDS_CHANGES' ? row.maNguoiGui : null,
            ...(venueId ? { maCumSan: venueId } : {}),
          },
          include: applicationInclude,
        });
        return applicationView(updated);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async removeVenue(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ maCumSan: number }[]>`SELECT maCumSan FROM cum_san WHERE maCumSan = ${id} FOR UPDATE`;
      if (!rows.length) throw new NotFoundException('Không tìm thấy cụm sân.');
      await tx.$queryRaw`SELECT maSan FROM san WHERE maCumSan = ${id} ORDER BY maSan FOR UPDATE`;
      const scope = { maCumSan: id };
      if (await tx.chiTietDatSan.count({ where: { san: scope } }))
        throw new ConflictException('Cụm sân đã có lịch sử đặt sân. Bạn có thể ẩn cụm với khách trong trang quản lý cụm.');
      await tx.hoSoChuSan.updateMany({ where: scope, data: { maCumSan: null, phienBan: { increment: 1 } } });
      await tx.anhCumSan.updateMany({ where: scope, data: { maCumSan: null } });
      await tx.taiKhoan.updateMany({
        where: { phanCong: { some: scope } },
        data: { phienBanQuanLy: { increment: 1 } },
      });
      await tx.taiKhoanCumSan.deleteMany({ where: scope });
      await tx.bangGia.deleteMany({ where: { san: scope } });
      await tx.san.deleteMany({ where: scope });
      await tx.cumSan.delete({ where: scope });
      return { message: 'Đã xóa cụm sân.' };
    });
  }

  private async requireVenue(
    tx: Prisma.TransactionClient,
    id: number,
    actor: AuthUser,
  ) {
    const venue = await tx.cumSan.findFirst({
      where: {
        maCumSan: id,
        ...(actor.role === 'ADMIN'
          ? {}
          : {
              phanCong: {
                some: { maTaiKhoan: actor.id, taiKhoan: { vaiTro: 'OWNER' } },
              },
            }),
      },
    });
    if (!venue)
      throw new ForbiddenException('Bạn không có quyền sửa cụm sân này.');
    return venue;
  }

  async updateVenue(id: number, actor: AuthUser, dto: UpdateVenueProfileDto) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maCumSan FROM cum_san WHERE maCumSan = ${id} FOR UPDATE`;
      const venue = await this.requireVenue(tx, id, actor);
      if (dto.imageIds)
        await this.attachImages(tx, dto.imageIds, actor.id, undefined, id);
      await tx.cumSan.update({
        where: { maCumSan: id },
        data: {
          ...profileData(dto),
          ...locationData(dto, venue),
        },
      });
    });
    this.events.notifyVenue(id);
    return { message: 'Đã cập nhật thông tin cụm sân.' };
  }

  async publish(id: number, actor: AuthUser, published: boolean) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maCumSan FROM cum_san WHERE maCumSan = ${id} FOR UPDATE`;
      const venue = await this.requireVenue(tx, id, actor);
      if (published) {
        const [images, readyCourt] = await Promise.all([
          tx.anhCumSan.count({ where: { maCumSan: id } }),
          tx.san.findFirst({
            where: { maCumSan: id, trangThai: 'ACTIVE', bangGia: { some: {} } },
          }),
        ]);
        if (!venue.soDienThoaiLienHe || !images || !readyCourt)
          throw new BadRequestException(
            'Cần số liên hệ, ít nhất một ảnh và một sân hoạt động có bảng giá trước khi công khai.',
          );
      }
      await tx.cumSan.update({
        where: { maCumSan: id },
        data: { congKhai: published },
      });
    });
    this.events.notifyVenue(id);
    return { published };
  }
}
