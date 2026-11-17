import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { AvailabilityGateway } from '../realtime/realtime.module.js';
import { vnpayConfig } from '../config/vnpay.config.js';
import { authConfig } from '../config/auth.config.js';
import {
  BookingsService,
  type BookingActor,
} from '../bookings/services/bookings.service.js';
import { BookingClock } from '../bookings/scheduling/booking-clock.js';
import { BookingHoldsService } from '../bookings/services/booking-holds.service.js';
import {
  bookingTransactionOptions,
  lockBooking,
} from '../bookings/scheduling/booking-locks.js';
import {
  VnpayGateway,
  VnpayQueryError,
  parseVnpayDate,
  type VnpayFields,
} from './vnpay.gateway.js';
import type { CreatePaymentDto } from './payment.dto.js';

const orderInclude = {
  chiTietDatSan: { include: { san: true } },
  thanhToan: true,
} as const;
const ack = (RspCode: string, Message: string) => ({ RspCode, Message });
type ReturnContext = {
  reference: string;
  bookingId: number;
  accessToken?: string;
  expires: number;
};

@Injectable()
export class PaymentsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentsService.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private cursor = 0;
  private readonly queries = new Map<
    string,
    { next: number; running?: Promise<boolean>; queryErrorCode?: string }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly availabilityEvents: AvailabilityGateway,
    private readonly bookings: BookingsService,
    private readonly clock: BookingClock,
    private readonly holds: BookingHoldsService,
    private readonly gateway: VnpayGateway,
    @Inject(vnpayConfig.KEY)
    private readonly config: ConfigType<typeof vnpayConfig>,
    @Inject(authConfig.KEY)
    private readonly auth: ConfigType<typeof authConfig>,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.reconcilePending().catch(() =>
        this.logger.warn('Chưa đối chiếu được giao dịch VNPay.'),
      );
    }, 60000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private available(): void {
    if (!this.config.enabled)
      throw new ServiceUnavailableException({
        code: 'PAYMENT_DISABLED',
        message: 'Thanh toán VNPay Sandbox chưa được bật.',
      });
  }

  private contextKey(): Buffer {
    return createHash('sha256')
      .update(`payment-return:${this.auth.session.secret}`)
      .digest();
  }

  private returnToken(context: ReturnContext): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.contextKey(), iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(context), 'utf8'),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('hex');
  }

  private readReturnToken(token: string): ReturnContext {
    try {
      if (!/^[a-f0-9]{64,2048}$/.test(token) || token.length % 2)
        throw new Error();
      const bytes = Buffer.from(token, 'hex');
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.contextKey(),
        bytes.subarray(0, 12),
      );
      decipher.setAuthTag(bytes.subarray(12, 28));
      const value: ReturnContext = JSON.parse(
        Buffer.concat([
          decipher.update(bytes.subarray(28)),
          decipher.final(),
        ]).toString('utf8'),
      );
      if (
        !value ||
        !Number.isSafeInteger(value.bookingId) ||
        value.bookingId < 1 ||
        !/^ASB[a-f0-9]{32}$/.test(value.reference) ||
        !Number.isFinite(value.expires) ||
        value.expires <= this.clock.now().getTime() ||
        (value.accessToken !== undefined &&
          !/^[a-f0-9]{64}$/.test(value.accessToken))
      )
        throw new Error();
      return value;
    } catch {
      throw new NotFoundException(
        'Thông tin quay về đã hết hạn hoặc không hợp lệ. Hãy mở liên kết đơn đã lưu.',
      );
    }
  }

  async create(
    id: number,
    actor: BookingActor,
    dto: CreatePaymentDto,
    ip: string,
  ) {
    this.available();
    const snapshot = await this.bookings.authorizedOrder(
      id,
      actor,
      dto.accessToken,
    );
    const key = createHmac('sha256', this.auth.session.secret)
      .update(
        `payment:${id}:${actor.user && snapshot.maTaiKhoan !== null ? `account:${actor.user.id}` : `guest:${snapshot.maTraCuuHash}`}:${dto.requestKey}`,
      )
      .digest('hex');
    const payment = await this.prisma.$transaction(async (tx) => {
      await lockBooking(
        tx,
        id,
        snapshot.chiTietDatSan.map((block) => block.maSan),
      );
      const order = await tx.donDat.findUniqueOrThrow({
        where: { maDon: id },
        include: orderInclude,
      });
      this.bookings.authorize(order, actor, dto.accessToken);
      const now = this.clock.now();
      if (
        order.trangThai !== 'PENDING_PAYMENT' ||
        order.hanGiuCho <= now ||
        !order.chiTietDatSan.length ||
        order.chiTietDatSan.some(
          (b) =>
            b.trangThai !== 'ACTIVE' ||
            b.batDau <= now ||
            b.san.trangThai !== 'ACTIVE',
        )
      )
        throw new ConflictException(
          'Đơn không còn đủ điều kiện thanh toán. Vui lòng kiểm tra lại lịch sân.',
        );
      if (
        order.thanhToan.some(
          (p) =>
            p.trangThai === 'SUCCEEDED' || p.trangThaiXuLy === 'NEEDS_REVIEW',
        )
      )
        throw new ConflictException(
          'Đơn đã có kết quả thanh toán cần xác nhận. Không tạo thêm giao dịch.',
        );
      // Resume the existing attempt before inspecting an old browser request key.
      // Return its stored signed URL verbatim; neither deadline is updated here.
      const active = order.thanhToan.find(
        (p) => p.trangThai === 'PENDING' && p.hanThanhToan > now,
      );
      if (active) return active;
      const previous = order.thanhToan.find((p) => p.khoaYeuCauHash === key);
      if (
        previous &&
        (previous.trangThai !== 'PENDING' || previous.hanThanhToan <= now)
      )
        throw new ConflictException({
          code: 'PAYMENT_ATTEMPT_FINISHED',
          message:
            'Lần thanh toán trước đã kết thúc. Vui lòng kiểm tra kết quả trước khi thử lại.',
        });
      if (order.thanhToan.length >= 10)
        throw new ConflictException(
          'Đơn đã đạt giới hạn số lần thanh toán. Vui lòng liên hệ chủ sân.',
        );
      const amount = order.tongTien.mul(100);
      if (!amount.isInteger() || amount.lte(0) || amount.toFixed(0).length > 12)
        throw new ConflictException(
          'Số tiền của đơn chưa phù hợp để thanh toán VNPay.',
        );
      const reference = 'ASB' + randomBytes(16).toString('hex');
      const paymentUrl = this.gateway.paymentUrl({
        reference,
        bookingId: id,
        amount: amount.toFixed(0),
        createdAt: now,
        expiresAt: order.hanGiuCho,
        ip,
      });
      return tx.thanhToan.create({
        data: {
          maDon: id,
          maYeuCau: reference,
          khoaYeuCauHash: key,
          congThanhToan: 'VNPAY',
          soTien: order.tongTien,
          hanThanhToan: order.hanGiuCho,
          urlThanhToan: paymentUrl,
          ngayTao: now,
          ngayCapNhat: now,
        },
      });
    }, bookingTransactionOptions);
    if (!payment.urlThanhToan)
      throw new ServiceUnavailableException(
        'Chưa tạo được địa chỉ thanh toán.',
      );
    return {
      reference: payment.maYeuCau,
      bookingId: id,
      paymentUrl: payment.urlThanhToan,
      expiresAt: payment.hanThanhToan.toISOString(),
      returnToken: this.returnToken({
        reference: payment.maYeuCau,
        bookingId: id,
        ...(snapshot.maTaiKhoan === null
          ? { accessToken: dto.accessToken }
          : {}),
        expires: this.clock.now().getTime() + 86400000,
      }),
    };
  }

  async recover(token: string, actor: BookingActor) {
    const context = this.readReturnToken(token);
    const payment = await this.prisma.thanhToan.findUnique({
      where: { maYeuCau: context.reference },
    });
    if (!payment || payment.maDon !== context.bookingId)
      throw new NotFoundException('Không tìm thấy giao dịch.');
    const order = await this.bookings.authorizedOrder(
      context.bookingId,
      actor,
      context.accessToken,
    );
    return {
      bookingId: order.maDon,
      reference: context.reference,
      ...(order.maTaiKhoan === null
        ? { guestAccessToken: context.accessToken }
        : {}),
    };
  }

  async status(reference: string, actor: BookingActor, token?: string) {
    const payment = await this.prisma.thanhToan.findUnique({
      where: { maYeuCau: reference },
    });
    if (!payment)
      throw new NotFoundException(
        'Không tìm thấy giao dịch hoặc bạn không có quyền xem.',
      );
    await this.bookings.authorizedOrder(payment.maDon, actor, token);
    return { bookingId: payment.maDon, reference: payment.maYeuCau };
  }

  async browserReturn(rawUrl: string): Promise<string> {
    const destination = new URL(this.config.resultUrl);
    const fields = this.gateway.verifyCallback(rawUrl);
    if (!fields) {
      destination.searchParams.set('error', 'invalid');
      return destination.href;
    }
    const payment = await this.prisma.thanhToan.findUnique({
      where: { maYeuCau: fields.vnp_TxnRef },
    });
    if (!payment || !payment.soTien.mul(100).equals(fields.vnp_Amount))
      destination.searchParams.set('error', 'invalid');
    else destination.searchParams.set('reference', payment.maYeuCau);
    // Browser returns never mutate payment or booking state.
    return destination.href;
  }

  async ipn(rawUrl: string) {
    const fields = this.gateway.verifyCallback(rawUrl);
    if (!fields) return ack('97', 'Invalid signature or parameters');
    try {
      return await this.apply(fields, 'IPN');
    } catch {
      this.logger.error(
        'Chưa ghi nhận được kết quả IPN VNPay; cổng cần gửi lại.',
      );
      return ack('99', 'Unable to commit payment result');
    }
  }

  private result(fields: VnpayFields, source: 'IPN' | 'QUERY') {
    const code = fields.vnp_ResponseCode,
      state = fields.vnp_TransactionStatus;
    if (code === '00' && state === '00') return 'SUCCEEDED';
    if (source === 'QUERY')
      return state === '02' ? 'FAILED' : state === '01' ? 'PENDING' : 'REVIEW';
    if (code === '24' && state !== '00') return 'CANCELLED';
    if (code === '11' && state !== '00') return 'EXPIRED';
    if (
      state === '02' &&
      ['09', '10', '12', '13', '51', '65', '75', '79', '99'].includes(code)
    )
      return 'FAILED';
    return 'REVIEW';
  }

  private async apply(fields: VnpayFields, source: 'IPN' | 'QUERY') {
    const snapshot = await this.prisma.thanhToan.findUnique({
      where: { maYeuCau: fields.vnp_TxnRef },
      include: { donDat: { include: { chiTietDatSan: true } } },
    });
    if (!snapshot) return ack('01', 'Order not found');
    if (!snapshot.soTien.mul(100).equals(fields.vnp_Amount))
      return ack('04', 'Invalid amount');
    const outcome = this.result(fields, source);
    const paidAt = parseVnpayDate(fields.vnp_PayDate ?? '');
    const transactionNo =
      fields.vnp_TransactionNo && !/^0+$/.test(fields.vnp_TransactionNo)
        ? fields.vnp_TransactionNo
        : null;
    if (outcome === 'SUCCEEDED' && (!paidAt || !transactionNo))
      return ack('99', 'Missing successful transaction details');
    const response = await this.prisma.$transaction(async (tx) => {
      await lockBooking(
        tx,
        snapshot.maDon,
        snapshot.donDat.chiTietDatSan.map((b) => b.maSan),
      );
      const payment = await tx.thanhToan.findUniqueOrThrow({
        where: { maThanhToan: snapshot.maThanhToan },
      });
      const order = await tx.donDat.findUniqueOrThrow({
        where: { maDon: snapshot.maDon },
        include: orderInclude,
      });
      if (!payment.soTien.mul(100).equals(fields.vnp_Amount))
        return ack('04', 'Invalid amount');
      if (payment.trangThai === 'SUCCEEDED') {
        if (outcome === 'SUCCEEDED' && transactionNo !== payment.maGiaoDichCong)
          return ack('99', 'Conflicting transaction identity');
        return ack('02', 'Already confirmed');
      }
      if (
        payment.maGiaoDichCong &&
        transactionNo &&
        payment.maGiaoDichCong !== transactionNo
      )
        return ack('99', 'Conflicting transaction identity');
      if (transactionNo) {
        const duplicate = await tx.thanhToan.findUnique({
          where: {
            congThanhToan_maGiaoDichCong: {
              congThanhToan: 'VNPAY',
              maGiaoDichCong: transactionNo,
            },
          },
        });
        if (duplicate && duplicate.maThanhToan !== payment.maThanhToan)
          return ack('99', 'Duplicate gateway transaction');
      }
      const now = this.clock.now();
      const common = {
        maGiaoDichCong: transactionNo ?? payment.maGiaoDichCong,
        maPhanHoiCong: fields.vnp_ResponseCode,
        trangThaiGiaoDichCong: fields.vnp_TransactionStatus,
        ngayNhanKetQua: now,
        ngayCapNhat: now,
      };
      if (outcome === 'SUCCEEDED') {
        let reason: string | null = null;
        if (order.trangThai !== 'PENDING_PAYMENT')
          reason =
            'Đơn đã hết hạn, được giải phóng hoặc đã xác nhận bởi giao dịch khác.';
        else if (order.hanGiuCho <= now || payment.hanThanhToan <= now)
          reason = 'Kết quả thanh toán đến sau thời hạn giữ chỗ.';
        else if (
          !paidAt ||
          paidAt < payment.ngayTao ||
          paidAt >= payment.hanThanhToan ||
          paidAt.getTime() > now.getTime() + 120000
        )
          reason = 'Thời điểm thanh toán không thuộc thời hạn hợp lệ.';
        else if (
          !order.tongTien.equals(payment.soTien) ||
          !order.chiTietDatSan.length ||
          order.chiTietDatSan.some(
            (b) =>
              b.trangThai !== 'ACTIVE' ||
              b.batDau <= now ||
              b.san.trangThai !== 'ACTIVE',
          )
        )
          reason = 'Đơn hoặc sân không còn đủ điều kiện xác nhận.';
        else if (
          order.thanhToan.some(
            (p) =>
              p.maThanhToan !== payment.maThanhToan &&
              (p.trangThai === 'SUCCEEDED' ||
                p.trangThaiXuLy === 'NEEDS_REVIEW'),
          )
        )
          reason = 'Đơn có giao dịch khác cần kiểm tra.';
        if (!reason) {
          const conflict = await tx.chiTietDatSan.findFirst({
            where: {
              maDon: { not: order.maDon },
              trangThai: 'ACTIVE',
              OR: order.chiTietDatSan.map((b) => ({
                maSan: b.maSan,
                batDau: { lt: b.ketThuc },
                ketThuc: { gt: b.batDau },
              })),
              donDat: {
                OR: [
                  { trangThai: 'CONFIRMED' },
                  { trangThai: 'PENDING_PAYMENT', hanGiuCho: { gt: now } },
                ],
              },
            },
            select: { maChiTiet: true },
          });
          if (conflict)
            reason = 'Khung giờ đã được một đơn khác đặt hoặc giữ chỗ.';
        }
        if (!reason)
          await tx.donDat.update({
            where: { maDon: order.maDon },
            data: { trangThai: 'CONFIRMED', ngayCapNhat: now },
          });
        else if (
          order.trangThai === 'PENDING_PAYMENT' &&
          order.hanGiuCho <= now
        )
          await tx.donDat.update({
            where: { maDon: order.maDon },
            data: { trangThai: 'EXPIRED', ngayCapNhat: now },
          });
        await tx.thanhToan.update({
          where: { maThanhToan: payment.maThanhToan },
          data: {
            ...common,
            trangThai: 'SUCCEEDED',
            thoiDiem: paidAt,
            trangThaiXuLy: reason ? 'NEEDS_REVIEW' : 'APPLIED',
            lyDoCanKiemTra: reason,
          },
        });
      } else if (outcome === 'REVIEW') {
        await tx.thanhToan.update({
          where: { maThanhToan: payment.maThanhToan },
          data: {
            ...common,
            trangThaiXuLy: 'NEEDS_REVIEW',
            lyDoCanKiemTra:
              'Cổng trả kết quả chưa thể kết luận; cần đối chiếu giao dịch.',
          },
        });
      } else if (outcome !== 'PENDING') {
        await tx.thanhToan.update({
          where: { maThanhToan: payment.maThanhToan },
          data: {
            ...common,
            trangThai: outcome,
            trangThaiXuLy: 'NOT_APPLICABLE',
            lyDoCanKiemTra: null,
          },
        });
      }
      return ack('00', 'Confirm success');
    }, bookingTransactionOptions);
    if (response.RspCode === '00' && outcome === 'SUCCEEDED') {
      await this.holds.forget(snapshot.maDon);
      await this.availabilityEvents.notifyCourts(
        snapshot.donDat.chiTietDatSan.map((block) => block.maSan),
      );
    }
    return response;
  }

  private async reconcile(reference: string, ip: string): Promise<boolean> {
    const recent = this.queries.get(reference);
    if (recent?.running) return recent.running;
    if (recent && recent.next > Date.now()) return false;
    const state = {
      next: Date.now() + 60000,
      running: undefined as Promise<boolean> | undefined,
      queryErrorCode: undefined as string | undefined,
    };
    const run = async () => {
      try {
        const payment = await this.prisma.thanhToan.findUnique({
          where: { maYeuCau: reference },
        });
        if (!payment || payment.trangThai === 'SUCCEEDED') return true;
        const fields = await this.gateway.query({
          reference,
          createdAt: payment.ngayTao,
          ip,
          now: this.clock.now(),
        });
        if (!fields) return false;
        const result = await this.apply(fields, 'QUERY');
        return result.RspCode === '00' || result.RspCode === '02';
      } catch (error) {
        if (error instanceof VnpayQueryError)
          state.queryErrorCode = error.providerCode;
        this.logger.warn(
          state.queryErrorCode
            ? `VNPay QueryDr trả mã ${state.queryErrorCode}; giữ nguyên trạng thái thanh toán đã biết.`
            : 'Chưa truy vấn được kết quả VNPay; giữ nguyên trạng thái đã biết.',
        );
        return false;
      } finally {
        state.running = undefined;
      }
    };
    state.running = run();
    this.queries.set(reference, state);
    if (this.queries.size > 1000)
      for (const [key, value] of this.queries)
        if (!value.running && value.next <= Date.now())
          this.queries.delete(key);
    return state.running;
  }

  async refresh(
    id: number,
    actor: BookingActor,
    token: string | undefined,
    ip: string,
  ) {
    const order = await this.bookings.authorizedOrder(id, actor, token);
    this.available();
    const payments = await this.prisma.thanhToan.findMany({
      where: { maDon: order.maDon, trangThai: { in: ['PENDING', 'EXPIRED'] } },
      orderBy: { maThanhToan: 'desc' },
      take: 10,
    });
    const results = await Promise.all(
      payments.map((payment) => this.reconcile(payment.maYeuCau, ip)),
    );
    return {
      verified: results.some(Boolean),
      queryErrorCode:
        payments
          .map((p) => this.queries.get(p.maYeuCau)?.queryErrorCode)
          .find(Boolean) ?? null,
      booking: await this.bookings.detail(id, actor, token),
    };
  }

  async reconcilePending(): Promise<void> {
    if (!this.config.enabled || this.running) return;
    this.running = true;
    try {
      const now = this.clock.now();
      const payments = await this.prisma.thanhToan.findMany({
        where: {
          congThanhToan: 'VNPAY',
          maThanhToan: { gt: this.cursor },
          trangThai: { in: ['PENDING', 'EXPIRED'] },
          ngayTao: {
            gte: new Date(now.getTime() - 86400000),
            lte: new Date(now.getTime() - 60000),
          },
        },
        orderBy: { maThanhToan: 'asc' },
        take: 10,
      });
      if (!payments.length) this.cursor = 0;
      for (const payment of payments) {
        this.cursor = payment.maThanhToan;
        await this.reconcile(payment.maYeuCau, '127.0.0.1');
      }
    } finally {
      this.running = false;
    }
  }
}
