import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { MailModule } from '../mail/mail.module.js';
import { GoogleIdentityModule } from './google/google-identity.module.js';
import { AuthController } from './controllers/auth.controller.js';
import { AuthService } from './services/auth.service.js';
import { AuthSecurityService } from './services/auth-security.service.js';
import { AuthSessionService } from './services/auth-session.service.js';
import { OtpService } from './services/otp.service.js';
import { AuthGuard, RolesGuard } from './guards/auth.guards.js';

@Module({
  imports: [PrismaModule, RedisModule, MailModule, GoogleIdentityModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSecurityService,
    AuthSessionService,
    OtpService,
    AuthGuard,
    RolesGuard,
  ],
  exports: [AuthGuard, RolesGuard, AuthSessionService, AuthSecurityService],
})
export class AuthModule {}
