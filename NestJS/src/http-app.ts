import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService, type ConfigType } from '@nestjs/config';
import session from 'express-session';
import { authConfig } from './config/auth.config.js';
import { RedisService } from './redis/redis.service.js';
import { csrfMiddleware } from './auth/middleware/csrf.middleware.js';
import { ChatGateway } from './chat/chat.gateway.js';

// Keep the HTTP/session/validation pipeline identical in production and integration tests.
export function configureHttpApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  // Production runs behind a trusted HTTPS reverse proxy (Caddy/Nginx).
  // This lets Express honor X-Forwarded-Proto so secure session cookies work.
  if (process.env.NODE_ENV === 'production') {
    const hops = Number(process.env.TRUST_PROXY_HOPS ?? '1');
    if (!Number.isSafeInteger(hops) || hops < 1 || hops > 5) {
      throw new Error('TRUST_PROXY_HOPS phải là số nguyên từ 1 đến 5.');
    }
    const expressApp = app.getHttpAdapter().getInstance() as {
      set?: (setting: string, value: unknown) => void;
    };
    expressApp.set?.('trust proxy', hops);
  }
  const origins = config
    .getOrThrow<string>('FRONTEND_ORIGINS')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const auth = app.get<ConfigType<typeof authConfig>>(authConfig.KEY);
  app.enableCors({ origin: origins, credentials: true });
  const sessionMiddleware = session({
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
  });
  app.use(sessionMiddleware);
  app.get(ChatGateway).configureSession(sessionMiddleware, origins);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.use('/api', csrfMiddleware(origins));
  app.setGlobalPrefix('api');
}
