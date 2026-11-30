import { Logger } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayInit,
  type OnGatewayConnection,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import type { Request, RequestHandler } from 'express';
import type { SessionData } from 'express-session';
import { AuthSessionService } from '../auth/services/auth-session.service.js';
import { ChatService, type ChatActor } from './chat.service.js';

// Keep the transport path shared with the public availability namespace.
@WebSocketGateway({
  namespace: '/support',
  path: '/api/booking-chat/socket.io',
  transports: ['websocket'],
  maxHttpBufferSize: 4096,
})
export class ChatGateway
  implements OnGatewayInit<Namespace>, OnGatewayConnection<Socket>
{
  @WebSocketServer() private server!: Namespace;
  private readonly logger = new Logger(ChatGateway.name);
  private sessionMiddleware?: RequestHandler;
  private origins: string[] = [];
  constructor(
    private readonly chat: ChatService,
    private readonly sessions: AuthSessionService,
  ) {}

  configureSession(middleware: RequestHandler, origins: string[]) {
    this.sessionMiddleware = middleware;
    this.origins = origins;
  }

  private async actor(socket: Socket): Promise<ChatActor> {
    const req = socket.request as Request;
    const session = await new Promise<SessionData | null | undefined>(
      (resolve, reject) => {
        req.sessionStore.get(req.sessionID, (error: unknown, stored) =>
          error ? reject(error) : resolve(stored),
        );
      },
    );
    const user = await this.sessions.resolveIdentity(session?.auth);
    if (
      socket.data.userId !== undefined &&
      socket.data.userId !== (user?.id ?? null)
    )
      throw new Error('Session changed');
    const token: unknown = socket.handshake.auth.accessToken;
    return { user, accessToken: typeof token === 'string' ? token : undefined };
  }

  private async allowed(socket: Socket) {
    const actor = await this.actor(socket);
    if (socket.data.conversationId !== undefined)
      await this.chat.access(socket.data.conversationId as number, actor);
    else if (
      !actor.user ||
      !['STAFF', 'OWNER'].includes(actor.user.role) ||
      !actor.user.venueIds.includes(socket.data.venueId as number)
    )
      throw new Error('No inbox access');
    return actor;
  }

  afterInit(server: Namespace) {
    if (!this.sessionMiddleware)
      throw new Error('Chat session is not configured.');
    server.server.engine.use(this.sessionMiddleware);
    server.use((socket, next) => {
      void (async () => {
        if (!this.origins.includes(socket.request.headers.origin ?? ''))
          throw new Error('Origin');
        const { conversationId, venueId } = socket.handshake.auth as {
          conversationId?: unknown;
          venueId?: unknown;
        };
        const value = conversationId ?? venueId;
        if (
          typeof value !== 'number' ||
          !Number.isSafeInteger(value) ||
          value < 1 ||
          value > 2147483647 ||
          (conversationId !== undefined && venueId !== undefined)
        )
          throw new Error('Invalid subscription');
        socket.data[
          conversationId !== undefined ? 'conversationId' : 'venueId'
        ] = value;
        const actor = await this.allowed(socket);
        socket.data.userId = actor.user?.id ?? null;
        next();
      })().catch(() => next(new Error('Không thể truy cập cuộc trò chuyện.')));
    });
  }

  handleConnection(socket: Socket) {
    void socket.join(
      socket.data.conversationId !== undefined
        ? `support-conversation:${socket.data.conversationId}`
        : `support-inbox:${socket.data.venueId}`,
    );
  }

  async publish(conversationId: number, venueId: number) {
    try {
      const members = new Set([
        ...(this.server.adapter.rooms.get(
          `support-conversation:${conversationId}`,
        ) ?? []),
        ...(this.server.adapter.rooms.get(`support-inbox:${venueId}`) ?? []),
      ]);
      for (const member of members) {
        const socket = this.server.sockets.get(member);
        if (!socket) continue;
        try {
          await this.allowed(socket);
          // Notify only; authenticated HTTP catch-up is authoritative and recovers missed events.
          socket.emit('support:updated', { conversationId, venueId });
        } catch {
          socket.disconnect();
        }
      }
    } catch {
      this.logger.warn('Chưa gửi được thông báo chat; lịch sử vẫn được lưu.');
    }
  }
}
