import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { VenuesService } from './venues.service.js';

@Controller()
export class VenuesController {
  constructor(private readonly auth: AuthService, private readonly venues: VenuesService) {}

  @Get('venues')
  publicVenues() { return this.venues.publicVenues(); }

  @Post('venue-applications')
  async apply(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.venues.submit(await this.auth.actor(request), body); }

  @Get('venue-applications/mine')
  async mine(@Req() request: Request) { return this.venues.mine(await this.auth.actor(request)); }

  @Get('admin/venue-applications')
  async applications(@Req() request: Request) { return this.venues.applications(await this.auth.actor(request)); }

  @Post('admin/venue-applications/:id/approve')
  async approve(@Req() request: Request, @Param('id') id: string) { return this.venues.decide(await this.auth.actor(request), id, true); }

  @Post('admin/venue-applications/:id/reject')
  async reject(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.decide(await this.auth.actor(request), id, false, body.lyDo); }

  @Get('managed/venues')
  async managed(@Req() request: Request) { return this.venues.managed(await this.auth.actor(request)); }

  @Get('managed/venues/:id')
  async detail(@Req() request: Request, @Param('id') id: string) { return this.venues.detail(await this.auth.actor(request), id); }

  @Patch('managed/venues/:id')
  async update(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.update(await this.auth.actor(request), id, body); }

  @Post('managed/venues/:id/courts')
  async court(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.addCourt(await this.auth.actor(request), id, body); }

  @Post('managed/venues/:id/hours')
  async hours(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.hours(await this.auth.actor(request), id, body); }

  @Post('managed/venues/:id/prices')
  async price(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.price(await this.auth.actor(request), id, body); }

  @Post('managed/venues/:id/cancellation-policy')
  async policy(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.policy(await this.auth.actor(request), id, body); }

  @Get('managed/venues/:id/readiness')
  async readiness(@Req() request: Request, @Param('id') id: string) { return this.venues.readiness(await this.auth.actor(request), id); }

  @Patch('managed/venues/:id/publication')
  async publish(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.publish(await this.auth.actor(request), id, body.congKhai); }

  @Get('managed/venues/:id/staff')
  async staff(@Req() request: Request, @Param('id') id: string) { return this.venues.staff(await this.auth.actor(request), id); }

  @Post('managed/venues/:id/staff')
  async assign(@Req() request: Request, @Param('id') id: string, @Body() body: Record<string, unknown>) { return this.venues.assign(await this.auth.actor(request), id, body); }

  @Patch('managed/venues/:id/staff/:userId/revoke')
  async revoke(@Req() request: Request, @Param('id') id: string, @Param('userId') userId: string) { return this.venues.revoke(await this.auth.actor(request), id, userId); }

  @Get('managed/venues/:id/calendar')
  async calendar(@Req() request: Request, @Param('id') id: string, @Query('date') date: string) { return this.venues.calendar(await this.auth.actor(request), id, date); }

  @Get('managed/venues/:id/orders')
  async orders(@Req() request: Request, @Param('id') id: string) { return this.venues.orders(await this.auth.actor(request), id); }

  @Get('managed/venues/:id/customers')
  async customers(@Req() request: Request, @Param('id') id: string) { return this.venues.customers(await this.auth.actor(request), id); }
}
