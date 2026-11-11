import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CourtManagementController } from './court-management.controller.js';
import { CourtManagementService } from './court-management.service.js';
import { CourtsController, VenuesController } from './venues.controller.js';
import { VenuesService } from './venues.service.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [VenuesController, CourtsController, CourtManagementController],
  providers: [VenuesService, CourtManagementService],
  exports: [VenuesService],
})
export class VenuesModule {}
