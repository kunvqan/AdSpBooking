import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';
import { BookingClock } from '../scheduling/booking-clock.js';

@Injectable()
export class BookingHoldsService {
  private readonly logger = new Logger(BookingHoldsService.name);
  constructor(
    private readonly redis: RedisService,
    private readonly clock: BookingClock,
  ) {}

  // Redis stores only temporary hold metadata, never contact details or Guest tokens.
  // MySQL deadlines remain authoritative even after a Redis restart/cache miss.
  async deadline(id: number, deadline: Date): Promise<string> {
    const value = deadline.toISOString();
    const seconds = Math.ceil(
      (deadline.getTime() - this.clock.now().getTime()) / 1000,
    );
    if (seconds > 0) {
      try {
        const key = `adspbooking:hold:${id}`;
        if ((await this.redis.read(key)) !== value)
          await this.redis.write(key, value, seconds);
      } catch {
        this.logger.warn(
          'Chưa đồng bộ được giữ chỗ Redis; sử dụng hạn giữ trong MySQL.',
        );
      }
    }
    return value;
  }

  async forget(id: number): Promise<void> {
    try {
      await this.redis.script(
        "return redis.call('DEL', KEYS[1])",
        [`adspbooking:hold:${id}`],
        [],
      );
    } catch {
      this.logger.warn(
        'Chưa xóa được bộ nhớ giữ chỗ Redis; dữ liệu sẽ tự hết hạn.',
      );
    }
  }
}
