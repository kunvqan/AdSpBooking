import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { VenuesModule } from './venues/venues.module.js';
import { authConfig } from './config/auth.config.js';
import { mailConfig } from './config/mail.config.js';
import { vnpayConfig } from './config/vnpay.config.js';
import { MailModule } from './mail/mail.module.js';
import { GoogleIdentityModule } from './auth/google/google-identity.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { MediaModule } from './media/media.module.js';
import { ChatModule } from './chat/chat.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../.env',
      load: [authConfig, mailConfig, vnpayConfig],
    }),
    PrismaModule,
    RedisModule,
    VenuesModule,
    MailModule,
    GoogleIdentityModule,
    AuthModule,
    UsersModule,
    BookingsModule,
    PaymentsModule,
    MediaModule,
    ChatModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
