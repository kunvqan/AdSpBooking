import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { configureHttpApp } from './http-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  configureHttpApp(app);
  app.enableShutdownHooks();

  await app.listen(Number(config.getOrThrow<string>('PORT')));
}
await bootstrap();
