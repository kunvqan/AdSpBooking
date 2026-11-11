import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../../auth/guards/auth.guards.js';
import { positiveInteger } from '../../venues/params.js';
import { SendBookingMessageDto } from '../dto/booking-chat.dto.js';
import { BookingChatGateway } from '../gateways/booking-chat.gateway.js';
import { BookingChatService } from '../services/booking-chat.service.js';

@Controller('bookings/:id/cancellation/messages')
@UseGuards(AuthGuard)
export class BookingChatController {
  constructor(
    private readonly chat: BookingChatService,
    private readonly gateway: BookingChatGateway,
  ) {}

  @Get()
  list(
    @Param('id') id: string,
    @Req() req: Request,
    @Query('before') before: unknown,
    @Query('after') after: unknown,
  ) {
    if (before !== undefined && after !== undefined)
      throw new BadRequestException('Chỉ chọn một hướng tải tin nhắn.');
    return this.chat.list(
      positiveInteger(id, 'Mã đơn'),
      req.currentUser!,
      before === undefined ? undefined : positiveInteger(before, 'Mã tin nhắn'),
      after === '0'
        ? 0
        : after === undefined
          ? undefined
          : positiveInteger(after, 'Mã tin nhắn'),
    );
  }

  @Post()
  async send(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: SendBookingMessageDto,
  ) {
    const bookingId = positiveInteger(id, 'Mã đơn');
    const message = await this.chat.send(bookingId, req.currentUser!, dto.text);
    await this.gateway.publish(bookingId, message);
    return message;
  }
}
