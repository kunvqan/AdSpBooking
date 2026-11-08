import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../../auth/guards/auth.guards.js';
import {
  TrangThaiDonDat,
  TrangThaiYeuCauHuy,
  VaiTro,
} from '../../generated/prisma/client.js';
import { calendarDate, positiveInteger } from '../../venues/params.js';
import { DecideCancellationDto } from '../dto/booking-cancellation.dto.js';
import { ManagedBookingsService } from '../services/managed-bookings.service.js';

@Controller('management/venues/:venueId/bookings')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.STAFF, VaiTro.OWNER)
export class ManagedBookingsController {
  constructor(private readonly bookings: ManagedBookingsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(
    @Param('venueId') venueId: string,
    @Query('date') date: unknown,
    @Query('courtId') courtId: unknown,
    @Query('status') status: unknown,
    @Query('cancellation') cancellation: unknown,
    @Query('page') page: unknown,
    @Req() req: Request,
  ) {
    const bookingStatus = Object.values(TrangThaiDonDat).find(
      (value) => value === status,
    );
    if (status !== undefined && !bookingStatus)
      throw new BadRequestException('Trạng thái đơn không hợp lệ.');
    const cancellationStatus = Object.values(TrangThaiYeuCauHuy).find(
      (value) => value === cancellation,
    );
    if (cancellation !== undefined && !cancellationStatus)
      throw new BadRequestException('Trạng thái yêu cầu hủy không hợp lệ.');
    if (date !== undefined) calendarDate(date);

    return this.bookings.list(
      positiveInteger(venueId, 'Mã cụm sân'),
      req.currentUser!.id,
      {
        date: typeof date === 'string' ? date : undefined,
        courtId:
          courtId === undefined
            ? undefined
            : positiveInteger(courtId, 'Mã sân'),
        status: bookingStatus,
        cancellationStatus,
        page: positiveInteger(page, 'Trang', 1, 1_000_000),
      },
    );
  }

  @Get(':bookingId')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Param('venueId') venueId: string,
    @Param('bookingId') bookingId: string,
    @Req() req: Request,
  ) {
    return this.bookings.detail(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(bookingId, 'Mã đơn'),
      req.currentUser!.id,
    );
  }

  @Post(':bookingId/cancellation/decision')
  @HttpCode(200)
  decideCancellation(
    @Param('venueId') venueId: string,
    @Param('bookingId') bookingId: string,
    @Body() dto: DecideCancellationDto,
    @Req() req: Request,
  ) {
    return this.bookings.decideCancellation(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(bookingId, 'Mã đơn'),
      req.currentUser!.id,
      dto,
    );
  }
}
