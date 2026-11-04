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

  async limit(key: string, max: number, windowSeconds: number): Promise<boolean> {
    if (!this.client.isReady) throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    const count = await this.client.incr(key);
    if (count === 1) await this.client.expire(key, windowSeconds);
    return count <= max;
  }

  async put(key: string, value: string, seconds: number): Promise<void> {
    if (!this.client.isReady) throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    await this.client.set(key, value, { EX: seconds });
  }

  async read(key: string): Promise<string | null> {
    if (!this.client.isReady) throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    return this.client.get(key);
  }

  async take(key: string): Promise<string | null> {
    if (!this.client.isReady) throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    return this.client.getDel(key);
  }

  async remove(key: string): Promise<void> {
    if (!this.client.isReady) throw new ServiceUnavailableException('Redis chưa sẵn sàng');
    await this.client.del(key);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.close();
    }
  }
}
