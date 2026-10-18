import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: ReturnType<typeof createClient>;

  constructor(config: ConfigService) {
    this.client = createClient({
      socket: {
        host: config.getOrThrow<string>('REDIS_HOST'),
        port: Number(config.getOrThrow<string>('REDIS_PORT')),
        connectTimeout: 5000,
        reconnectStrategy: (retries) => (retries < 3 ? 500 : false),
      },
      password: config.getOrThrow<string>('REDIS_PASSWORD'),
      disableOfflineQueue: true,
    });

    this.client.on('error', (error: Error) => {
      this.logger.error(error.message);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.connect();
    await this.ping();
    this.logger.log('Kết nối Redis thành công');
  }

  async ping(): Promise<string> {
    if (!this.client.isReady) {
      throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    }

    return this.client.ping();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.close();
    }
  }
}
