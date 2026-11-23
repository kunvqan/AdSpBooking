import {
  BadRequestException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { RedisService } from '../redis/redis.service.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';

type Place = { address: string; longitude: number; latitude: number };
const cooldown = `
local t = redis.call('TIME')
local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
local last = tonumber(redis.call('GET', KEYS[2]) or '0')
if redis.call('EXISTS', KEYS[1]) == 1 or now - last < 1100 then return 0 end
redis.call('SET', KEYS[1], ARGV[1], 'PX', 12000)
redis.call('SET', KEYS[2], now, 'EX', 60)
return 1`;
const unlock = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0`;

@Injectable()
export class VenueLocationService {
  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    private readonly security: AuthSecurityService,
  ) {}

  private provider() {
    if (this.config.get<string>('GEOCODING_ENABLED') === 'false')
      throw new ServiceUnavailableException(
        'Tìm địa chỉ tạm tắt. Bạn vẫn có thể chọn ghim và nhập địa chỉ.',
      );
    const raw =
      this.config.get<string>('GEOCODING_BASE_URL')?.trim() ||
      'https://nominatim.openstreetmap.org';
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new ServiceUnavailableException(
        'Cấu hình dịch vụ địa chỉ không hợp lệ.',
      );
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new ServiceUnavailableException(
        'Cấu hình dịch vụ địa chỉ không hợp lệ.',
      );
    return url.href.replace(/\/+$/, '');
  }

  private place(value: unknown): Place | null {
    if (!value || typeof value !== 'object') return null;
    const data = value as Record<string, unknown>;
    if (
      typeof data.display_name !== 'string' ||
      data.display_name.trim().length < 5 ||
      !['string', 'number'].includes(typeof data.lon) ||
      !['string', 'number'].includes(typeof data.lat)
    )
      return null;
    const longitude = Number(data.lon),
      latitude = Number(data.lat);
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      Math.abs(longitude) > 180 ||
      Math.abs(latitude) > 90
    )
      return null;
    return {
      address: data.display_name.trim().slice(0, 255),
      longitude,
      latitude,
    };
  }

  private async query(
    kind: 'search' | 'reverse',
    params: Record<string, string>,
    userId: number,
  ): Promise<unknown> {
    const base = this.provider();
    await this.security.limit('venue-location-user', String(userId), 20, 60);
    const url = new URL(`${base}/${kind}`);
    url.search = new URLSearchParams({
      format: 'jsonv2',
      'accept-language': 'vi',
      ...params,
    }).toString();
    const hash = createHash('sha256').update(url.href).digest('hex');
    const cacheKey = `adspbooking:geocoding:cache:${hash}`;
    const cached = await this.redis.read(cacheKey);
    if (cached) return JSON.parse(cached) as unknown;
    // One shared gate for the whole application, not one limiter per browser/IP.
    const key = 'adspbooking:geocoding:inflight',
      token = randomUUID();
    const acquired = await this.redis.script(
      cooldown,
      [key, 'adspbooking:geocoding:last-start'],
      [token],
    );
    if (acquired !== 1)
      throw new HttpException(
        {
          message:
            'Dịch vụ địa chỉ đang bận. Vui lòng chờ một chút rồi thử lại.',
          retryAfterSeconds: 2,
        },
        429,
      );
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent':
            'AdSpBooking/1.0 (https://github.com/kunvqan/AdSpBooking)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
        redirect: 'error',
      });
      if (!response.ok) throw new Error('Geocoding unavailable');
      const body: unknown = await response.json();
      const result =
        kind === 'search'
          ? Array.isArray(body)
            ? body
                .map((item) => this.place(item))
                .filter((item): item is Place => item !== null)
                .slice(0, 5)
            : null
          : this.place(body);
      if (kind === 'search' && result === null)
        throw new Error('Invalid geocoding response');
      await this.redis.write(cacheKey, JSON.stringify(result), 86400);
      return result;
    } catch {
      throw new ServiceUnavailableException(
        'Chưa tra được địa chỉ. Bạn có thể giữ ghim và nhập địa chỉ đầy đủ, hoặc thử lại sau.',
      );
    } finally {
      await this.redis.script(unlock, [key], [token]).catch(() => {});
    }
  }

  async search(raw: unknown, userId: number) {
    if (
      typeof raw !== 'string' ||
      raw.trim().length < 3 ||
      raw.trim().length > 255
    )
      throw new BadRequestException('Nhập từ 3 đến 255 ký tự để tìm địa chỉ.');
    return {
      items: await this.query(
        'search',
        { q: raw.trim(), limit: '5', countrycodes: 'vn' },
        userId,
      ),
    };
  }

  async reverse(rawLongitude: unknown, rawLatitude: unknown, userId: number) {
    const number = (value: unknown, max: number) => {
      if (
        typeof value !== 'string' ||
        !/^-?\d+(?:\.\d+)?$/.test(value) ||
        !Number.isFinite(Number(value)) ||
        Math.abs(Number(value)) > max
      )
        throw new BadRequestException('Vị trí không hợp lệ.');
      return Number(value).toFixed(7);
    };
    const lon = number(rawLongitude, 180),
      lat = number(rawLatitude, 90);
    return {
      item: await this.query('reverse', { lon, lat, zoom: '18' }, userId),
    };
  }
}
