import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../auth/guards/auth.guards.js';
import { AuthSessionService } from '../auth/services/auth-session.service.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';
import { positiveInteger } from '../venues/params.js';
import { ChatService } from './chat.service.js';
import { ChatGateway } from './chat.gateway.js';
import { SendChatDto, StartChatDto } from './chat.dto.js';

@Controller()
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly gateway: ChatGateway,
    private readonly sessions: AuthSessionService,
    private readonly security: AuthSecurityService,
  ) {}

  private async actor(req: Request, accessToken?: string) {
    const authenticated = Boolean(req.session.auth);
    const user = await this.sessions.current(req);
    if (authenticated && !user)
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn.');
    return { user, accessToken };
  }

  @Get('chat/venues/:id/conversation')
  async current(@Param('id') id: string, @Req() req: Request) {
    return {
      conversation: await this.chat.current(
        positiveInteger(id, 'Mã cụm sân'),
        (await this.actor(req)).user,
      ),
    };
  }

  @Post('chat/venues/:id/conversation')
  @HttpCode(200)
  async start(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: StartChatDto,
  ) {
    await this.security.limit('chat-start-ip', req.ip ?? 'unknown', 20, 600);
    const result = await this.chat.start(
      positiveInteger(id, 'Mã cụm sân'),
      (await this.actor(req)).user,
      req.sessionID,
      dto,
    );
    await this.gateway.publish(result.id, result.venue.id);
    return result;
  }

  @Get('chat/conversations')
  @UseGuards(AuthGuard)
  list(@Req() req: Request, @Query('page') page?: string) {
    return this.chat.list(
      req.currentUser!,
      undefined,
      positiveInteger(page, 'Trang', 1, 100000),
    );
  }

  @Get('management/venues/:id/conversations')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('STAFF', 'OWNER')
  inbox(
    @Param('id') id: string,
    @Req() req: Request,
    @Query('page') page?: string,
  ) {
    return this.chat.list(
      req.currentUser!,
      positiveInteger(id, 'Mã cụm sân'),
      positiveInteger(page, 'Trang', 1, 100000),
    );
  }

  @Get('chat/conversations/:id')
  async detail(
    @Param('id') id: string,
    @Req() req: Request,
    @Headers('x-chat-token') token?: string,
  ) {
    return this.chat.detail(
      positiveInteger(id, 'Mã cuộc trò chuyện'),
      await this.actor(req, token),
    );
  }

  @Get('chat/conversations/:id/messages')
  async messages(
    @Param('id') id: string,
    @Req() req: Request,
    @Headers('x-chat-token') token?: string,
    @Query('before') before?: string,
    @Query('after') after?: string,
  ) {
    if (before !== undefined && after !== undefined)
      throw new BadRequestException('Chỉ chọn một hướng tải tin nhắn.');
    return this.chat.messages(
      positiveInteger(id, 'Mã cuộc trò chuyện'),
      await this.actor(req, token),
      before === undefined ? undefined : positiveInteger(before, 'Mã tin nhắn'),
      after === '0'
        ? 0
        : after === undefined
          ? undefined
          : positiveInteger(after, 'Mã tin nhắn'),
    );
  }

  @Post('chat/conversations/:id/claim')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('STAFF', 'OWNER')
  async claim(@Param('id') id: string, @Req() req: Request) {
    await this.security.limit(
      'chat-claim-user',
      String(req.currentUser!.id),
      30,
      60,
    );
    const result = await this.chat.claim(
      positiveInteger(id, 'Mã cuộc trò chuyện'),
      req.currentUser!,
    );
    await this.gateway.publish(result.id, result.venue.id);
    return result;
  }

  @Post('chat/conversations/:id/messages')
  async send(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: SendChatDto,
  ) {
    const actor = await this.actor(req, dto.accessToken);
    const conversationId = positiveInteger(id, 'Mã cuộc trò chuyện');
    await this.chat.access(conversationId, actor);
    await this.security.limit(
      'chat-send',
      actor.user
        ? `user:${actor.user.id}`
        : `guest:${this.security.hash(dto.accessToken!)}`,
      30,
      60,
    );
    const result = await this.chat.send(conversationId, actor, dto);
    await this.gateway.publish(conversationId, result.venueId);
    return result.message;
  }
}
