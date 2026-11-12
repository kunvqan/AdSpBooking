import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CourtManagementController } from './court-management.controller.js';
import { CourtManagementService } from './court-management.service.js';
import { CourtsController, VenuesController } from './venues.controller.js';
import { VenuesService } from './venues.service.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { OwnerApplicationsService } from './owner-applications.service.js';
import {
  OwnerApplicationsController,
  ReviewOwnerApplicationsController,
  VenueProfileController,
} from './venues.controller.js';

@Module({
  imports: [PrismaModule, AuthModule, RealtimeModule],
  controllers: [
    VenuesController,
    CourtsController,
    CourtManagementController,
    OwnerApplicationsController,
    ReviewOwnerApplicationsController,
    VenueProfileController,
  ],
  providers: [VenuesService, CourtManagementService, OwnerApplicationsService],
  exports: [VenuesService],
})
export class VenuesModule {}
