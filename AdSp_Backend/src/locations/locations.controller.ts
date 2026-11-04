import { Controller, Get, Param } from '@nestjs/common';
import { provinces, wards } from './locations.js';

@Controller('locations')
export class LocationsController {
  @Get('provinces')
  provinces() { return provinces(); }

  @Get('provinces/:code/wards')
  wards(@Param('code') code: string) { return wards(code); }
}
