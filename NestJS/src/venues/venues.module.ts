import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CourtsController, VenuesController } from './venues.controller.js';
import { VenuesService } from './venues.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [VenuesController, CourtsController],
  providers: [VenuesService],
  exports: [VenuesService],
})
export class VenuesModule {}
