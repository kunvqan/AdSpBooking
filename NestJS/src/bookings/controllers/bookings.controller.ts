import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
  HttpCode,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../../auth/guards/auth.guards.js';
import { AuthSessionService } from '../../auth/services/auth-session.service.js';
import { AuthSecurityService } from '../../auth/services/auth-security.service.js';
import { positiveInteger } from '../../venues/params.js';
import { RequestCancellationDto } from '../dto/booking-cancellation.dto.js';
import {
  ConfirmRescheduleDto,
  QuoteRescheduleDto,
} from '../dto/booking-reschedule.dto.js';
import { BookingsService } from '../services/bookings.service.js';
import {
  CreateBookingDto,
  QuoteBookingDto,
  ReleaseBookingDto,
} from '../dto/booking.dto.js';

@Controller()
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly sessions: AuthSessionService,
    private readonly security: AuthSecurityService,
  ) {}
  private async actor(req: Request) {
    const wasAuthenticated = Boolean(req.session.auth);
    const user = await this.sessions.current(req);
    if (wasAuthenticated && !user)
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      );
    return { user, sessionId: req.sessionID };
  }
  @Get('courts/:id/availability') availability(
    @Param('id') id: string,
    @Query('date') date: string,
  ) {
    return this.bookings.availability(positiveInteger(id, 'Mã sân'), date);
  }
  @Post('bookings/quote') @HttpCode(200) quote(@Body() dto: QuoteBookingDto) {
    return this.bookings.quote(dto);
  }
  @Get('venues/:id/availability') venueAvailability(
    @Param('id') id: string,
    @Query('date') date: string,
  ) {
    return this.bookings.venueAvailability(
      positiveInteger(id, 'Mã cụm sân'),
      date,
    );
  }
  @Post('bookings') @HttpCode(201) async create(
    @Body() dto: CreateBookingDto,
    @Req() req: Request,
  ) {
    await this.security.limit(
      'booking-create-ip',
      req.ip ?? 'unknown',
      30,
      600,
    );
    return this.bookings.create(dto, await this.actor(req));
  }
  @Get('bookings/:id') async detail(
    @Param('id') id: string,
    @Req() req: Request,
    @Headers('x-booking-token') token?: string,
  ) {
    return this.bookings.detail(
      positiveInteger(id, 'Mã đơn'),
      await this.actor(req),
      token,
    );
  }
  @Post('bookings/:id/release') @HttpCode(200) async release(
    @Param('id') id: string,
    @Body() dto: ReleaseBookingDto,
    @Req() req: Request,
  ) {
    return this.bookings.release(
      positiveInteger(id, 'Mã đơn'),
      await this.actor(req),
      dto.accessToken,
    );
  }
  @Post('bookings/:id/reschedule/quote')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  quoteReschedule(
    @Param('id') id: string,
    @Body() dto: QuoteRescheduleDto,
    @Req() req: Request,
  ) {
    return this.bookings.quoteReschedule(
      positiveInteger(id, 'Mã đơn'),
      req.currentUser!.id,
      dto,
    );
  }
  @Post('bookings/:id/reschedule')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  confirmReschedule(
    @Param('id') id: string,
    @Body() dto: ConfirmRescheduleDto,
    @Req() req: Request,
  ) {
    return this.bookings.confirmReschedule(
      positiveInteger(id, 'Mã đơn'),
      req.currentUser!.id,
      dto,
    );
  }
  @Post('bookings/:id/cancellation')
  @UseGuards(AuthGuard)
  requestCancellation(
    @Param('id') id: string,
    @Body() dto: RequestCancellationDto,
    @Req() req: Request,
  ) {
    return this.bookings.requestCancellation(
      positiveInteger(id, 'Mã đơn'),
      req.currentUser!.id,
      dto.reason,
    );
  }
  @Get('me/bookings') @UseGuards(AuthGuard) mine(
    @Req() req: Request,
    @Query('page') page?: string,
  ) {
    return this.bookings.mine(
      req.currentUser!.id,
      positiveInteger(page, 'Trang', 1, 1000000),
    );
  }
}
