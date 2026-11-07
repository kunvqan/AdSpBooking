import { Controller, Get, Param, Query } from '@nestjs/common';
import { calendarDate, positiveInteger, searchText } from './params.js';
import { VenuesService } from './venues.service.js';
import { mapBounds } from './map-bounds.js';

@Controller('venues')
export class VenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Get()
  list(
    @Query('q') query: unknown,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
  ) {
    return this.venues.list(
      searchText(query),
      positiveInteger(page, 'Trang', 1, 1_000_000),
      positiveInteger(pageSize, 'Số kết quả', 6, 24),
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
