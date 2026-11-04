import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { BookingService } from './booking.service.js';

@Controller()
export class BookingController {
  constructor(private readonly auth: AuthService, private readonly booking: BookingService) {}

  @Get('venues/:id/availability')
  availability(@Param('id') id: string, @Query('date') date: string) { return this.booking.availability(id, date); }

  @Post('booking/quote')
  quote(@Body() body: Record<string, unknown>) { return this.booking.quote(body); }

  @Post('booking/hold')
  async hold(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.booking.hold(await this.auth.actor(request), body); }

  @Get('bookings/mine')
  async mine(@Req() request: Request) { return this.booking.mine(await this.auth.actor(request)); }

  @Post('bookings/:id/cancel-hold')
  async cancel(@Req() request: Request, @Param('id') id: string) { return this.booking.cancel(await this.auth.actor(request), id); }
}
