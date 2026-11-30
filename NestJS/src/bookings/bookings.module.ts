import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BookingClock } from './scheduling/booking-clock.js';
import { BookingHoldsService } from './services/booking-holds.service.js';
import { BookingsService } from './services/bookings.service.js';
import { BookingsController } from './controllers/bookings.controller.js';
import { ManagedBookingsController } from './controllers/managed-bookings.controller.js';
import { ManagedBookingsService } from './services/managed-bookings.service.js';
import { RealtimeModule } from '../realtime/realtime.module.js';

@Module({
  imports: [PrismaModule, RedisModule, AuthModule, RealtimeModule],
  providers: [
    BookingClock,
    BookingHoldsService,
    BookingsService,
    ManagedBookingsService,
  ],
  controllers: [
    BookingsController,
    ManagedBookingsController,
  ],
  exports: [BookingsService, BookingClock, BookingHoldsService],
})
export class BookingsModule {}
