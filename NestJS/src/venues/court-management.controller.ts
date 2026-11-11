import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../auth/guards/auth.guards.js';
import { VaiTro } from '../generated/prisma/client.js';
import {
  CreateCourtDto,
  SaveCourtPriceDto,
  UpdateCourtDto,
} from './court-management.dto.js';
import { CourtManagementService } from './court-management.service.js';
import { positiveInteger } from './params.js';

@Controller('management/venues/:venueId/courts')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.OWNER)
export class CourtManagementController {
  constructor(private readonly courts: CourtManagementService) {}

  @Post()
  create(
    @Param('venueId') venueId: string,
    @Req() req: Request,
    @Body() dto: CreateCourtDto,
  ) {
    return this.courts.create(
      positiveInteger(venueId, 'Mã cụm sân'),
      req.currentUser!.id,
      dto,
    );
  }

  @Patch(':courtId')
  update(
    @Param('venueId') venueId: string,
    @Param('courtId') courtId: string,
    @Req() req: Request,
    @Body() dto: UpdateCourtDto,
  ) {
    return this.courts.update(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(courtId, 'Mã sân'),
      req.currentUser!.id,
      dto,
    );
  }

  @Get(':courtId/prices')
  prices(
    @Param('venueId') venueId: string,
    @Param('courtId') courtId: string,
    @Req() req: Request,
  ) {
    return this.courts.prices(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(courtId, 'Mã sân'),
      req.currentUser!.id,
    );
  }

  @Post(':courtId/prices')
  createPrice(
    @Param('venueId') venueId: string,
    @Param('courtId') courtId: string,
    @Req() req: Request,
    @Body() dto: SaveCourtPriceDto,
  ) {
    return this.courts.savePrice(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(courtId, 'Mã sân'),
      req.currentUser!.id,
      dto,
    );
  }

  @Patch(':courtId/prices/:priceId')
  updatePrice(
    @Param('venueId') venueId: string,
    @Param('courtId') courtId: string,
    @Param('priceId') priceId: string,
    @Req() req: Request,
    @Body() dto: SaveCourtPriceDto,
  ) {
    return this.courts.savePrice(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(courtId, 'Mã sân'),
      req.currentUser!.id,
      dto,
      positiveInteger(priceId, 'Mã bảng giá'),
    );
  }

  @Delete(':courtId/prices/:priceId')
  deletePrice(
    @Param('venueId') venueId: string,
    @Param('courtId') courtId: string,
    @Param('priceId') priceId: string,
    @Req() req: Request,
  ) {
    return this.courts.deletePrice(
      positiveInteger(venueId, 'Mã cụm sân'),
      positiveInteger(courtId, 'Mã sân'),
      req.currentUser!.id,
      positiveInteger(priceId, 'Mã bảng giá'),
    );
  }
}
