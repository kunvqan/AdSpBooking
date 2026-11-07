import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check() {
    try {
      await Promise.all([
        this.prisma.$queryRaw`SELECT 1`,
        this.redis.ping(),
      ]);

      return {
        status: 'ok',
        mysql: 'up',
        redis: 'up',
      };
    } catch {
      throw new ServiceUnavailableException(
        'Kết nối MySQL hoặc Redis chưa sẵn sàng',
      );
    }
  }
}
