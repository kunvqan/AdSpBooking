import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const adapter = new PrismaMariaDb({
      host: config.getOrThrow<string>('MYSQL_HOST'),
      port: Number(config.getOrThrow<string>('MYSQL_PORT')),
      user: config.getOrThrow<string>('MYSQL_USER'),
      password: config.getOrThrow<string>('MYSQL_PASSWORD'),
      database: config.getOrThrow<string>('MYSQL_DATABASE'),
      connectionLimit: 5,
    });

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    await this.$queryRaw`SELECT 1`;
    this.logger.log('Kết nối MySQL thành công');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
