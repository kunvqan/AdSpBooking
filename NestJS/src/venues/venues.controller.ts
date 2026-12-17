import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { calendarDate, positiveInteger, searchText } from './params.js';
import { VenuesService } from './venues.service.js';
import { mapBounds } from './map-bounds.js';
import { VenueLocationService } from './venue-location.service.js';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../auth/guards/auth.guards.js';
import { OwnerApplicationsService } from './owner-applications.service.js';
import {
  OwnerApplicationDto,
  PublishVenueDto,
  ReviewOwnerApplicationDto,
  UpdateVenueProfileDto,
  UpdateOwnerApplicationDto,
  ApplicationVersionDto,
} from './court-management.dto.js';

@Controller('venues')
export class VenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Get()
  list(
    @Query('q') query: unknown,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
    @Query('province') province: unknown,
    @Query('ward') ward: unknown,
  ) {
    return this.venues.list(
      searchText(query),
      positiveInteger(page, 'Trang', 1, 1_000_000),
      positiveInteger(pageSize, 'Số kết quả', 6, 24),
      searchText(province),
      searchText(ward),
    );
  }

  @Get('map')
  map(@Query('q') query: unknown, @Query('bbox') bounds: unknown) {
    return this.venues.map(searchText(query), mapBounds(bounds));
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.venues.detail(positiveInteger(id, 'Mã cụm sân'));
  }
}

@Controller('venue-locations')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER', 'OWNER', 'ADMIN')
export class VenueLocationController {
  constructor(private readonly locations: VenueLocationService) {}
  @Get('search') search(@Query('q') q: unknown, @Req() req: Request) {
    return this.locations.search(q, req.currentUser!.id);
  }
  @Get('reverse') reverse(
    @Query('longitude') longitude: unknown,
    @Query('latitude') latitude: unknown,
    @Req() req: Request,
  ) {
    return this.locations.reverse(longitude, latitude, req.currentUser!.id);
  }
}

@Controller('courts')
export class CourtsController {
  constructor(private readonly venues: VenuesService) {}

  @Get(':id/prices')
  prices(@Param('id') id: string, @Query('date') date: unknown) {
    return this.venues.prices(
      positiveInteger(id, 'Mã sân'),
      calendarDate(date),
    );
  }
}

@Controller('owner-applications')
@UseGuards(AuthGuard)
export class OwnerApplicationsController {
  constructor(private readonly applications: OwnerApplicationsService) {}
  @Get() list(@Req() req: Request, @Query('page') page: unknown) {
    return this.applications.list(
      req.currentUser!.id,
      positiveInteger(page, 'Trang', 1, 100000),
    );
  }
  @Post()
  @UseGuards(RolesGuard)
  @Roles('CUSTOMER', 'OWNER')
  submit(@Req() req: Request, @Body() dto: OwnerApplicationDto) {
    return this.applications.submit(req.currentUser!.id, dto);
  }
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles('CUSTOMER', 'OWNER')
  resubmit(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: UpdateOwnerApplicationDto,
  ) {
    return this.applications.submit(
      req.currentUser!.id,
      dto,
      positiveInteger(id, 'Mã hồ sơ'),
    );
  }
  @Post(':id/cancel')
  @HttpCode(200)
  @UseGuards(RolesGuard)
  @Roles('CUSTOMER', 'OWNER')
  cancel(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: ApplicationVersionDto,
  ) {
    return this.applications.cancel(
      positiveInteger(id, 'Mã hồ sơ'),
      req.currentUser!.id,
      dto.version,
    );
  }
}

@Controller('admin/owner-applications')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class ReviewOwnerApplicationsController {
  constructor(private readonly applications: OwnerApplicationsService) {}
  @Get() list(@Query('page') page: unknown, @Query('status') status: unknown) {
    return this.applications.list(
      null,
      positiveInteger(page, 'Trang', 1, 100000),
      typeof status === 'string' ? status : 'PENDING',
    );
  }
  @Post(':id/review') review(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: ReviewOwnerApplicationDto,
  ) {
    return this.applications.review(
      positiveInteger(id, 'Mã hồ sơ'),
      req.currentUser!.id,
      dto,
    );
  }
}

@Controller('management/venues/:id')
@UseGuards(AuthGuard, RolesGuard)
@Roles('OWNER', 'ADMIN')
export class VenueProfileController {
  constructor(private readonly applications: OwnerApplicationsService) {}
  @Delete()
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.applications.removeVenue(positiveInteger(id, 'Mã cụm sân'));
  }
  @Patch() update(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: UpdateVenueProfileDto,
  ) {
    return this.applications.updateVenue(
      positiveInteger(id, 'Mã cụm sân'),
      req.currentUser!,
      dto,
    );
  }
  @Patch('publication') publish(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: PublishVenueDto,
  ) {
    return this.applications.publish(
      positiveInteger(id, 'Mã cụm sân'),
      req.currentUser!,
      dto.published,
    );
  }
}
