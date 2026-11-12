import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { VnpayGateway } from './vnpay.gateway.js';
import { RealtimeModule } from '../realtime/realtime.module.js';

@Module({
  imports: [PrismaModule, AuthModule, BookingsModule, RealtimeModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, VnpayGateway],
  exports: [PaymentsService, VnpayGateway],
})
export class PaymentsModule {}
