import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { VenuesModule } from '../venues/venues.module.js';
import { AccessService } from './access.service.js';
import {
  AdminUsersController,
  VenueReportsController,
  ManagementController,
} from './access.controller.js';
import { ProfileController } from './profile.controller.js';

@Module({
  imports: [AuthModule, PrismaModule, VenuesModule],
  providers: [AccessService],
  controllers: [
    AdminUsersController,
    ManagementController,
    ProfileController,
    VenueReportsController,
  ],
})
export class UsersModule {}
