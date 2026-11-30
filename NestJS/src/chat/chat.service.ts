import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { bookingTransactionOptions } from '../bookings/scheduling/booking-locks.js';
import type { StartChatDto, SendChatDto } from './chat.dto.js';

const conversationFields = {
  maHoiThoai: true,
  maCumSan: true,
  maKhachHang: true,
  maNguoiPhuTrach: true,
  tenKhach: true,
  maTruyCapHash: true,
  ngayCapNhat: true,
  cumSan: { select: { tenCumSan: true } },
  nguoiPhuTrach: {
    select: {
      maTaiKhoan: true,
      hoTen: true,
      vaiTro: true,
      ngayXacThucEmail: true,
      biKhoa: true,
      phanCong: { select: { maCumSan: true } },
    },
  },
} satisfies Prisma.HoiThoaiSelect;

type Conversation = Prisma.HoiThoaiGetPayload<{
  select: typeof conversationFields;
}>;
export type ChatActor = { user: AuthUser | null; accessToken?: string };
const hidden = () => new NotFoundException('Không tìm thấy cuộc trò chuyện.');

function managerActive(row: Conversation) {
  const manager = row.nguoiPhuTrach;
  return Boolean(
    manager &&
    ['STAFF', 'OWNER'].includes(manager.vaiTro) &&
    manager.ngayXacThucEmail &&
    !manager.biKhoa &&
    manager.phanCong.some((p) => p.maCumSan === row.maCumSan),
  );
}

function conversationView(row: Conversation, isManager: boolean) {
  const active = managerActive(row);
  return {
    id: row.maHoiThoai,
    venue: { id: row.maCumSan, name: row.cumSan.tenCumSan },
    customerName: row.tenKhach,
    isGuest: row.maKhachHang === null,
    managerName: active ? row.nguoiPhuTrach!.hoTen : null,
    status: active ? ('ACTIVE' as const) : ('WAITING' as const),
    isManager,
    canClaim: isManager && !active,
    canSend: !isManager || active,
    updatedAt: row.ngayCapNhat.toISOString(),
  };
}

const messageFields = {
  maTinNhan: true,
  maNguoiGui: true,
  phiaGui: true,
  tenNguoiGui: true,
  noiDung: true,
  thoiGianGui: true,
  khoaYeuCau: true,
} satisfies Prisma.TinNhanSelect;
function messageView(
  row: Prisma.TinNhanGetPayload<{ select: typeof messageFields }>,
) {
  if (row.phiaGui === null || row.tenNguoiGui === null || row.khoaYeuCau === null)
    throw new Error('Conversation message metadata is missing.');
  return {
    id: row.maTinNhan,
    senderId: row.maNguoiGui,
    side: row.phiaGui,
    senderName: row.tenNguoiGui,
    text: row.noiDung,
    sentAt: row.thoiGianGui.toISOString(),
    requestKey: row.khoaYeuCau,
  };
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly security: AuthSecurityService,
  ) {}

  async access(
    id: number,
    actor: ChatActor,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const row = await db.hoiThoai.findUnique({
      where: { maHoiThoai: id },
      select: conversationFields,
    });
    if (!row) throw hidden();
    const customer =
      row.maKhachHang !== null
        ? actor.user?.id === row.maKhachHang
        : !actor.user &&
          typeof actor.accessToken === 'string' &&
          /^[a-f0-9]{64}$/.test(actor.accessToken) &&
          this.security.hash(actor.accessToken) === row.maTruyCapHash;
    const manager =
      actor.user &&
      ['STAFF', 'OWNER'].includes(actor.user.role) &&
      actor.user.venueIds.includes(row.maCumSan);
    if (
      !customer &&
      (!manager ||
        (managerActive(row) && row.maNguoiPhuTrach !== actor.user?.id))
    )
      throw hidden();
    return { row, view: conversationView(row, !customer) };
  }

  async current(venueId: number, user: AuthUser | null) {
    if (!user) return null;
    const row = await this.prisma.hoiThoai.findUnique({
      where: {
        maCumSan_maKhachHang: { maCumSan: venueId, maKhachHang: user.id },
      },
      select: conversationFields,
    });
    return row ? conversationView(row, false) : null;
  }

  async start(
    venueId: number,
    user: AuthUser | null,
    sessionId: string,
    dto: StartChatDto,
  ) {
    const venue = await this.prisma.cumSan.findUnique({
      where: { maCumSan: venueId, congKhai: true },
      select: { maCumSan: true },
    });
    if (!venue) throw new NotFoundException('Không tìm thấy cụm sân.');
    if (user && user.role !== 'CUSTOMER')
      throw new ForbiddenException('Dùng hộp thư cụm sân để tiếp nhận khách.');
    if (!user && !dto.guestName)
      throw new BadRequestException('Vui lòng nhập tên của bạn.');
    const accessToken = user
      ? undefined
      : this.security.hash(
          `venue-chat:${sessionId}:${venueId}:${dto.requestKey}`,
        );
    const hash = accessToken ? this.security.hash(accessToken) : null;
    const where: Prisma.HoiThoaiWhereUniqueInput = user
      ? { maCumSan_maKhachHang: { maCumSan: venueId, maKhachHang: user.id } }
      : { maTruyCapHash: hash! };
    const row = await this.prisma.hoiThoai
      .upsert({
        where,
        create: {
          maCumSan: venueId,
          maKhachHang: user?.id,
          tenKhach: user?.name ?? dto.guestName!,
          maTruyCapHash: hash,
        },
        update: {},
        select: conversationFields,
      })
      .catch(async (error: unknown) => {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error;
        // Concurrent first opens must resolve to the same account/Guest conversation.
        return this.prisma.hoiThoai.findUniqueOrThrow({
          where,
          select: conversationFields,
        });
      });
    return {
      ...conversationView(row, false),
      ...(accessToken ? { accessToken } : {}),
    };
  }

  private managerWhere(
    user: AuthUser,
    venueId: number,
  ): Prisma.HoiThoaiWhereInput {
    if (
      !['STAFF', 'OWNER'].includes(user.role) ||
      !user.venueIds.includes(venueId)
    )
      throw hidden();
    return {
      maCumSan: venueId,
      AND: [{ OR: [{ maKhachHang: null }, { maKhachHang: { not: user.id } }] }],
      OR: [
        { maNguoiPhuTrach: null },
        { maNguoiPhuTrach: user.id },
        {
          nguoiPhuTrach: {
            is: {
              OR: [
                { vaiTro: { notIn: ['STAFF', 'OWNER'] } },
                { ngayXacThucEmail: null },
                { biKhoa: true },
                { phanCong: { none: { maCumSan: venueId } } },
              ],
            },
          },
        },
      ],
    };
  }

  async list(user: AuthUser, venueId?: number, page = 1) {
    const where: Prisma.HoiThoaiWhereInput =
      venueId !== undefined
        ? this.managerWhere(user, venueId)
        : { maKhachHang: user.id };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.hoiThoai.count({ where }),
      this.prisma.hoiThoai.findMany({
        where,
        select: conversationFields,
        orderBy: [{ ngayCapNhat: 'desc' }, { maHoiThoai: 'desc' }],
        skip: (page - 1) * 20,
        take: 20,
      }),
    ]);
    return {
      items: rows.map((row) => conversationView(row, venueId !== undefined)),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / 20)),
    };
  }

  async detail(id: number, actor: ChatActor) {
    return (await this.access(id, actor)).view;
  }

  async messages(
    id: number,
    actor: ChatActor,
    before?: number,
    after?: number,
  ) {
    const { view } = await this.access(id, actor);
    const rows = await this.prisma.tinNhan.findMany({
      where: { maHoiThoai: id, maTinNhan: { lt: before, gt: after } },
      orderBy: { maTinNhan: after === undefined ? 'desc' : 'asc' },
      take: 31,
      select: messageFields,
    });
    const items = rows.slice(0, 30);
    return {
      conversation: view,
      hasMore: rows.length > 30,
      items: (after === undefined ? items.reverse() : items).map(messageView),
    };
  }

  async claim(id: number, user: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maHoiThoai FROM hoi_thoai WHERE maHoiThoai = ${id} FOR UPDATE`;
      const row = await tx.hoiThoai.findUnique({
        where: { maHoiThoai: id },
        select: conversationFields,
      });
      if (
        !row ||
        !['STAFF', 'OWNER'].includes(user.role) ||
        !user.venueIds.includes(row.maCumSan) ||
        row.maKhachHang === user.id
      )
        throw hidden();
      const view = conversationView(row, true);
      if (managerActive(row)) {
        if (row.maNguoiPhuTrach === user.id) return view;
        throw new ConflictException('Cuộc trò chuyện đã có người tiếp nhận.');
      }
      const current = await tx.taiKhoanCumSan.findUnique({
        where: {
          maTaiKhoan_maCumSan: { maTaiKhoan: user.id, maCumSan: row.maCumSan },
        },
      });
      if (!current) throw hidden();
      return conversationView(
        await tx.hoiThoai.update({
          where: { maHoiThoai: id },
          data: { maNguoiPhuTrach: user.id },
          select: conversationFields,
        }),
        true,
      );
    }, bookingTransactionOptions);
  }

  async send(id: number, actor: ChatActor, dto: SendChatDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT maHoiThoai FROM hoi_thoai WHERE maHoiThoai = ${id} FOR UPDATE`;
      const { row, view } = await this.access(id, actor, tx);
      if (!view.canSend)
        throw new ForbiddenException(
          'Hãy tiếp nhận cuộc trò chuyện trước khi trả lời.',
        );
      const side = view.isManager ? 'MANAGER' : 'CUSTOMER';
      const previous = await tx.tinNhan.findUnique({
        where: {
          maHoiThoai_khoaYeuCau: { maHoiThoai: id, khoaYeuCau: dto.requestKey },
        },
        select: messageFields,
      });
      if (previous) {
        if (
          previous.noiDung !== dto.text ||
          previous.phiaGui !== side ||
          previous.maNguoiGui !== (actor.user?.id ?? null)
        )
          throw new ConflictException(
            'Mã gửi tin đã được dùng cho nội dung khác.',
          );
        return { message: messageView(previous), venueId: row.maCumSan };
      }
      const message = await tx.tinNhan.create({
        data: {
          maHoiThoai: id,
          maNguoiGui: actor.user?.id ?? null,
          phiaGui: side,
          tenNguoiGui: actor.user?.name ?? row.tenKhach,
          noiDung: dto.text,
          khoaYeuCau: dto.requestKey,
        },
        select: messageFields,
      });
      await tx.hoiThoai.update({
        where: { maHoiThoai: id },
        data: { ngayCapNhat: new Date() },
      });
      return { message: messageView(message), venueId: row.maCumSan };
    }, bookingTransactionOptions);
  }
}
