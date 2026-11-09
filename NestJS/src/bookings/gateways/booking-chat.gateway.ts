import { Logger } from '@nestjs/common';
import {
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Request, RequestHandler } from 'express';
import type { SessionData } from 'express-session';
import type { Server, Socket } from 'socket.io';
import { AuthSessionService } from '../../auth/services/auth-session.service.js';
import {
  BookingChatService,
  type BookingMessage,
} from '../services/booking-chat.service.js';

type Events = {
  'chat:message': (message: BookingMessage) => void;
};
type ChatSocket = Socket<
  Record<string, never>,
  Events,
  Record<string, never>,
  { bookingId: number }
>;
type ChatServer = Server<
  Record<string, never>,
  Events,
  Record<string, never>,
  { bookingId: number }
>;

const room = (id: number) => `booking-chat:${id}`;

@WebSocketGateway({
  path: '/api/booking-chat/socket.io',
  transports: ['websocket'],
  maxHttpBufferSize: 4096,
})
export class BookingChatGateway
  implements OnGatewayInit<ChatServer>, OnGatewayConnection<ChatSocket>
{
  @WebSocketServer()
  private server!: ChatServer;
  private sessionMiddleware?: RequestHandler;
  private origins: string[] = [];
  private readonly logger = new Logger(BookingChatGateway.name);

  constructor(
    private readonly sessions: AuthSessionService,
    private readonly chat: BookingChatService,
  ) {}

  configureSession(middleware: RequestHandler, origins: string[]) {
    this.sessionMiddleware = middleware;
    this.origins = origins;
  }

  afterInit(server: ChatServer) {
    if (!this.sessionMiddleware)
      throw new Error('Booking chat session is not configured.');
    server.engine.use(this.sessionMiddleware);
    server.use((socket, next) => {
      const origin = socket.request.headers.origin;
      const { bookingId } = socket.handshake.auth as { bookingId?: unknown };
      if (
        !origin ||
        !this.origins.includes(origin) ||
        typeof bookingId !== 'number' ||
        !Number.isSafeInteger(bookingId) ||
        bookingId < 1 ||
        bookingId > 2147483647
      ) {
        next(new Error('Không thể truy cập cuộc chat.'));
        return;
      }
      void this.canReceive(socket, bookingId).then((allowed) => {
        if (!allowed) {
          next(new Error('Không thể truy cập cuộc chat.'));
          return;
        }
        socket.data.bookingId = bookingId;
        next();
      });
    });
  }

  handleConnection(socket: ChatSocket) {
    void socket.join(room(socket.data.bookingId));
  }

  private async canReceive(socket: ChatSocket, bookingId: number) {
    const request = socket.request as Request;
    try {
      // The handshake snapshot can outlive logout or a role change.
      const session = await new Promise<SessionData | null | undefined>(
        (resolve, reject) => {
          request.sessionStore.get(
            request.sessionID,
            (error: unknown, stored) =>
              error ? reject(error) : resolve(stored),
          );
        },
      );
      const actor = await this.sessions.resolveIdentity(session?.auth);
      return Boolean(
        actor && (await this.chat.access(bookingId, actor)).canSend,
      );
    } catch {
      return false;
    }
  }

  async publish(id: number, message: BookingMessage) {
    try {
      const members = this.server.sockets.adapter.rooms.get(room(id));
      await Promise.all(
        [...(members ?? [])].map(async (member) => {
          const socket = this.server.sockets.sockets.get(member);
          if (!socket) return;
          if (await this.canReceive(socket, id))
            socket.emit('chat:message', message);
          else socket.disconnect();
        }),
      );
    } catch {
      this.logger.warn('Could not push a saved booking message.');
    }
  }
}
