import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard, Roles, RolesGuard } from '../auth/guards/auth.guards.js';
import { VaiTro } from '../generated/prisma/client.js';
import { positiveInteger, searchText } from '../venues/params.js';
import { AccessService } from './access.service.js';
import { UpdateAccessDto } from './access.dto.js';

@Controller('admin/users')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.ADMIN)
export class AdminUsersController {
  constructor(private readonly access: AccessService) {}
  @Get() list(
    @Query('q') q: unknown,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
  ) {
    return this.access.users(
      searchText(q),
      positiveInteger(page, 'Trang', 1, 1000000),
      positiveInteger(pageSize, 'Số kết quả', 10, 50),
    );
  }
  @Patch(':id/access') update(
    @Param('id') id: string,
    @Body() dto: UpdateAccessDto,
    @Req() req: Request,
  ) {
    return this.access.update(
      positiveInteger(id, 'Mã tài khoản'),
      dto,
      req.currentUser!,
    );
  }
}

@Controller('management/venues')
@UseGuards(AuthGuard, RolesGuard)
@Roles(VaiTro.ADMIN, VaiTro.OWNER, VaiTro.STAFF)
export class ManagementController {
  constructor(private readonly access: AccessService) {}
  @Get() list(@Req() req: Request) {
    return this.access.managedVenues(req.currentUser!);
  }
  @Get(':id') detail(@Param('id') id: string, @Req() req: Request) {
    return this.access.managedVenue(
      positiveInteger(id, 'Mã cụm sân'),
      req.currentUser!,
    );
  }
}
