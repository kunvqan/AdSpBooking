import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../../auth/auth.types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  bookingTransactionOptions,
  lockBooking,
} from '../scheduling/booking-locks.js';

const messageFields = {
  maTinNhan: true,
  maNguoiGui: true,
  noiDung: true,
  thoiGianGui: true,
} satisfies Prisma.TinNhanSelect;

function messageView(
  message: Prisma.TinNhanGetPayload<{ select: typeof messageFields }>,
) {
  return {
    id: message.maTinNhan,
    senderId: message.maNguoiGui,
    text: message.noiDung,
    sentAt: message.thoiGianGui.toISOString(),
  };
}

export type BookingMessage = ReturnType<typeof messageView>;

@Injectable()
export class BookingChatService {
  constructor(private readonly prisma: PrismaService) {}

  async access(
    id: number,
    actor: AuthUser,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const order = await db.donDat.findUnique({
      where: { maDon: id },
      select: {
        maTaiKhoan: true,
        trangThai: true,
        chiTietDatSan: { select: { san: { select: { maCumSan: true } } } },
        yeuCauHuy: {
          orderBy: { maYeuCauHuy: 'desc' },
          take: 1,
          select: {
            trangThai: true,
            maNguoiYeuCau: true,
            nguoiXuLy: {
              select: {
                maTaiKhoan: true,
                hoTen: true,
                vaiTro: true,
                ngayXacThucEmail: true,
                biKhoa: true,
                phanCong: { select: { maCumSan: true } },
              },
            },
            nguoiYeuCau: { select: { hoTen: true } },
          },
        },
      },
    });
    const request = order?.yeuCauHuy[0];
    const manager = request?.nguoiXuLy;
    if (
      order?.trangThai !== 'CANCELLED' ||
      request?.trangThai !== 'APPROVED' ||
      order.maTaiKhoan !== request.maNguoiYeuCau ||
      !manager ||
      manager.maTaiKhoan === request.maNguoiYeuCau ||
      actor.role === 'ADMIN'
    )
      throw new NotFoundException('Không tìm thấy cuộc chat.');

    const customerId = request.maNguoiYeuCau;
    const isCustomer = actor.id === customerId;
    const venueIds = new Set(manager.phanCong.map(({ maCumSan }) => maCumSan));
    const canSend =
      (manager.vaiTro === 'STAFF' || manager.vaiTro === 'OWNER') &&
      Boolean(manager.ngayXacThucEmail) &&
      !manager.biKhoa &&
      order.chiTietDatSan.length > 0 &&
      order.chiTietDatSan.every(({ san }) => venueIds.has(san.maCumSan));
    if (!isCustomer && (actor.id !== manager.maTaiKhoan || !canSend))
      throw new NotFoundException('Không tìm thấy cuộc chat.');

    return {
      canSend,
      otherId: isCustomer ? manager.maTaiKhoan : customerId,
      otherName: isCustomer ? manager.hoTen : request.nguoiYeuCau.hoTen,
    };
  }

  async list(id: number, actor: AuthUser, before?: number, after?: number) {
    const { canSend, otherId, otherName } = await this.access(id, actor);
    const pageSize = 30;
    const rows = await this.prisma.tinNhan.findMany({
      where: {
        maDon: id,
        maTinNhan: { lt: before, gt: after },
        OR: [
          { maNguoiGui: actor.id, maNguoiNhan: otherId },
          { maNguoiGui: otherId, maNguoiNhan: actor.id },
        ],
      },
      orderBy: { maTinNhan: after === undefined ? 'desc' : 'asc' },
      take: pageSize + 1,
      select: messageFields,
    });
    const page = rows.slice(0, pageSize);
    return {
      canSend,
      otherName,
      hasMore: rows.length > pageSize,
      items: (after === undefined ? page.reverse() : page).map(messageView),
    };
  }

  async send(id: number, actor: AuthUser, text: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockBooking(tx, id, []);
      const { canSend, otherId } = await this.access(id, actor, tx);
      if (!canSend)
        throw new ForbiddenException(
          'Cuộc chat hiện chỉ cho phép xem lịch sử.',
        );
      const message = await tx.tinNhan.create({
        data: {
          maDon: id,
          maNguoiGui: actor.id,
          maNguoiNhan: otherId,
          noiDung: text,
        },
        select: messageFields,
      });
      return messageView(message);
    }, bookingTransactionOptions);
  }
}
