import {
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createHmac, randomBytes } from 'node:crypto';
import { authConfig } from '../../config/auth.config.js';
import { RedisService } from '../../redis/redis.service.js';

@Injectable()
export class AuthSecurityService {
  constructor(
    private readonly redis: RedisService,
    @Inject(authConfig.KEY)
    private readonly settings: ConfigType<typeof authConfig>,
  ) {}

  hash(value: string): string {
    return createHmac('sha256', this.settings.otp.secret)
      .update(value)
      .digest('hex');
  }

  token(): string {
    return randomBytes(24).toString('hex');
  }

  async limit(
    scope: string,
    identity: string,
    count: number,
    seconds: number,
  ): Promise<void> {
    const key = `adspbooking:limit:${scope}:${this.hash(identity)}`;
    const result = await this.redis.script(
      `
      local n = redis.call('INCR', KEYS[1])
      if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
      if n > tonumber(ARGV[2]) then return redis.call('TTL', KEYS[1]) end
      return -1`,
      [key],
      [String(seconds), String(count)],
    );
    if (typeof result === 'number' && result >= 0) {
      throw new HttpException(
        {
          message: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
          retryAfterSeconds: Math.max(1, result),
        },
        429,
      );
    }
  }

  async issueTicket(
    scope: string,
    binding: string,
    payload: unknown,
    seconds = 300,
  ): Promise<string> {
    const token = this.token();
    await this.redis.write(
      `adspbooking:ticket:${scope}:${this.hash(token)}`,
      JSON.stringify({ binding: this.hash(binding), payload }),
      seconds,
    );
    return token;
  }

  async takeTicket<T>(
    scope: string,
    token: string,
    binding: string,
  ): Promise<T> {
    const result = await this.redis.script(
      `
      local raw = redis.call('GET', KEYS[1])
      if not raw then return false end
      local data = cjson.decode(raw)
      if data.binding ~= ARGV[1] then return false end
      redis.call('DEL', KEYS[1])
      return cjson.encode(data.payload)`,
      [`adspbooking:ticket:${scope}:${this.hash(token)}`],
      [this.hash(binding)],
    );
    if (typeof result !== 'string')
      throw new UnauthorizedException(
        'Yêu cầu đã hết hạn hoặc không hợp lệ. Vui lòng bắt đầu lại.',
      );
    return JSON.parse(result) as T;
  }
}
