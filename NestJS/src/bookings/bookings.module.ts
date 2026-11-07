import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BookingClock } from './booking-clock.js';
import { BookingHoldsService } from './booking-holds.service.js';
import { BookingsService } from './bookings.service.js';
import { BookingsController } from './bookings.controller.js';

@Module({
  imports: [PrismaModule, RedisModule, AuthModule],
  providers: [BookingClock, BookingHoldsService, BookingsService],
  controllers: [BookingsController],
  exports: [BookingsService, BookingClock, BookingHoldsService],
})
export class BookingsModule {}
