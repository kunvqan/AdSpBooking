import { NestFactory } from '@nestjs/core';
import { ConfigService, type ConfigType } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import session from 'express-session';
import { AppModule } from './app.module.js';
import { authConfig } from './config/auth.config.js';
import { RedisService } from './redis/redis.service.js';
import { csrfMiddleware } from './auth/csrf.middleware.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const frontendOrigins = config
    .getOrThrow<string>('FRONTEND_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: frontendOrigins,
    credentials: true,
  });

  const auth = app.get<ConfigType<typeof authConfig>>(authConfig.KEY);
  app.use(
    session({
      name: auth.session.cookieName,
      secret: auth.session.secret,
      store: app.get(RedisService).createSessionStore(auth.session.ttlSeconds),
      resave: false,
      saveUninitialized: false,
      rolling: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: auth.session.secure,
        maxAge: auth.session.ttlSeconds * 1000,
        path: '/api',
      },
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.use('/api', csrfMiddleware(frontendOrigins));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  await app.listen(Number(config.getOrThrow<string>('PORT')));
}
await bootstrap();
