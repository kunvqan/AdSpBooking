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
import { BookingChatController } from './controllers/booking-chat.controller.js';
import { BookingChatService } from './services/booking-chat.service.js';
import { BookingChatGateway } from './gateways/booking-chat.gateway.js';
import { RealtimeModule } from '../realtime/realtime.module.js';

@Module({
  imports: [PrismaModule, RedisModule, AuthModule, RealtimeModule],
  providers: [
    BookingClock,
    BookingHoldsService,
    BookingsService,
    ManagedBookingsService,
    BookingChatService,
    BookingChatGateway,
  ],
  controllers: [
    BookingsController,
    ManagedBookingsController,
    BookingChatController,
  ],
  exports: [BookingsService, BookingClock, BookingHoldsService],
})
export class BookingsModule {}
