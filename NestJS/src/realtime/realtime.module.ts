import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

// Share the existing Socket.IO transport; this public namespace never carries booking identities.
@WebSocketGateway({
  namespace: '/availability',
  path: '/api/booking-chat/socket.io',
  transports: ['websocket'],
  maxHttpBufferSize: 4096,
})
export class AvailabilityGateway implements OnGatewayInit<Namespace> {
  @WebSocketServer() private server!: Namespace;
  private readonly logger = new Logger(AvailabilityGateway.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  afterInit(server: Namespace) {
    server.use((socket: Socket, next) => {
      const origins = this.config
        .getOrThrow<string>('FRONTEND_ORIGINS')
        .split(',')
        .map((value) => value.trim());
      const id: unknown = socket.handshake.auth.venueId;
      if (
        !origins.includes(socket.handshake.headers.origin ?? '') ||
        typeof id !== 'number' ||
        !Number.isSafeInteger(id) ||
        id < 1 ||
        id > 2147483647
      ) {
        next(new Error('Không thể theo dõi lịch sân.'));
        return;
      }
      void this.prisma.cumSan
        .findUnique({
          where: { maCumSan: id, congKhai: true },
          select: { maCumSan: true },
        })
        .then(async (venue) => {
          if (!venue) {
            next(new Error('Không tìm thấy cụm sân.'));
            return;
          }
          await socket.join(`venue-availability:${id}`);
          next();
        })
        .catch(() => next(new Error('Chưa thể theo dõi lịch sân.')));
    });
  }

  notifyVenue(venueId: number): void {
    this.server
      ?.to(`venue-availability:${venueId}`)
      .emit('availability:changed', { venueId });
  }

  async notifyCourts(courtIds: number[]): Promise<void> {
    try {
      const courts = await this.prisma.san.findMany({
        where: { maSan: { in: [...new Set(courtIds)] } },
        select: { maCumSan: true },
        distinct: ['maCumSan'],
      });
      for (const court of courts) this.notifyVenue(court.maCumSan);
    } catch {
      // Publishing is best effort after commit; periodic HTTP refresh remains the fallback.
      this.logger.warn('Chưa gửi được thông báo thay đổi lịch sân.');
    }
  }
}

@Module({
  imports: [PrismaModule],
  providers: [AvailabilityGateway],
  exports: [AvailabilityGateway],
})
export class RealtimeModule {}
