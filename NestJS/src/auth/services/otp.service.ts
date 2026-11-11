import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { randomInt } from 'node:crypto';
import { authConfig } from '../../config/auth.config.js';
import { MailService, type OtpPurpose } from '../../mail/mail.service.js';
import { RedisService } from '../../redis/redis.service.js';
import { AuthSecurityService } from './auth-security.service.js';

export type PendingAuth =
  | {
      kind: 'register';
      email: string;
      phone: string;
      name: string;
      passwordHash: string;
    }
  | { kind: 'reset-password'; email: string; userId: number; version: number }
  | { kind: 'noop-reset'; email: string }
  | {
      kind: 'google-link';
      email: string;
      googleId: string;
      name: string;
      userId: number | null;
      version: number | null;
    };

type Challenge = {
  binding: string;
  payload: PendingAuth;
  digest: string;
  attempts: number;
  expiresAt: number;
  resendAt: number;
  state: 'sending' | 'active';
};

@Injectable()
export class OtpService {
  constructor(
    private readonly redis: RedisService,
    private readonly mail: MailService,
    private readonly security: AuthSecurityService,
    @Inject(authConfig.KEY)
    private readonly config: ConfigType<typeof authConfig>,
  ) {}

  private key(id: string) {
    return `adspbooking:otp:${id}`;
  }
  private purpose(payload: PendingAuth): OtpPurpose {
    if (payload.kind === 'noop-reset') return 'reset-password';
    if (payload.kind === 'google-link') return 'link-google';
    return payload.kind;
  }
  private summary(id: string, record: Challenge) {
    const [name, domain] = record.payload.email.split('@');
    return {
      kind: 'otp' as const,
      challengeId: id,
      emailHint: `${name.slice(0, 2)}***@${domain}`,
      purpose: this.purpose(record.payload),
      expiresAt: record.expiresAt,
      resendAt: record.resendAt,
      serverNow: Date.now(),
    };
  }

  private async compareAndSet(
    id: string,
    before: string,
    after: string | null,
    seconds: number,
  ): Promise<boolean> {
    return (
      (await this.redis.script(
        `
      if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
      if ARGV[2] == '' then redis.call('DEL', KEYS[1]) else redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]) end
      return 1`,
        [this.key(id)],
        [before, after ?? '', String(seconds)],
      )) === 1
    );
  }

  private async deliver(id: string, record: Challenge, code: string) {
    const before = JSON.stringify(record);
    try {
      if (record.payload.kind !== 'noop-reset')
        await this.mail.sendOtp(
          record.payload.email,
          code,
          this.purpose(record.payload),
        );
      const active = { ...record, state: 'active' as const };
      const remaining = Math.max(
        1,
        Math.ceil((record.expiresAt - Date.now()) / 1000),
      );
      if (
        !(await this.compareAndSet(
          id,
          before,
          JSON.stringify(active),
          remaining,
        ))
      )
        throw new BadRequestException(
          'Yêu cầu xác thực đã hết hạn. Vui lòng bắt đầu lại.',
        );
      return this.summary(id, active);
    } catch (error) {
      await this.compareAndSet(id, before, null, 1);
      throw error;
    }
  }

  async start(payload: PendingAuth, sessionId: string, ip: string) {
    await this.security.limit('otp-send-ip', ip, 20, 3600);
    await this.security.limit('otp-send-email', payload.email, 5, 3600);
    const id = this.security.token();
    const code = String(randomInt(0, 1_000_000)).padStart(
      this.config.otp.length,
      '0',
    );
    const record: Challenge = {
      binding: this.security.hash(sessionId),
      payload,
      digest: this.security.hash(`${id}:${code}`),
      attempts: this.config.otp.maxAttempts,
      expiresAt: Date.now() + this.config.otp.ttlSeconds * 1000,
      resendAt: Date.now() + this.config.otp.resendSeconds * 1000,
      state: 'sending',
    };
    await this.redis.write(
      this.key(id),
      JSON.stringify(record),
      this.config.otp.ttlSeconds,
    );
    return this.deliver(id, record, code);
  }

  async resend(id: string, sessionId: string, ip: string) {
    const raw = await this.redis.read(this.key(id));
    if (!raw)
      throw new BadRequestException('OTP đã hết hạn. Vui lòng bắt đầu lại.');
    const record = JSON.parse(raw) as Challenge;
    if (record.binding !== this.security.hash(sessionId))
      throw new BadRequestException('Yêu cầu xác thực không hợp lệ.');
    if (record.state !== 'active' || Date.now() < record.resendAt) {
      throw new HttpException(
        {
          message: 'Vui lòng chờ trước khi gửi lại OTP.',
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((record.resendAt - Date.now()) / 1000),
          ),
        },
        429,
      );
    }
    await this.security.limit('otp-send-ip', ip, 20, 3600);
    await this.security.limit('otp-send-email', record.payload.email, 5, 3600);
    const code = String(randomInt(0, 1_000_000)).padStart(
      this.config.otp.length,
      '0',
    );
    const next: Challenge = {
      ...record,
      state: 'sending',
      attempts: this.config.otp.maxAttempts,
      digest: this.security.hash(`${id}:${code}`),
      expiresAt: Date.now() + this.config.otp.ttlSeconds * 1000,
      resendAt: Date.now() + this.config.otp.resendSeconds * 1000,
    };
    if (
      !(await this.compareAndSet(
        id,
        raw,
        JSON.stringify(next),
        this.config.otp.ttlSeconds,
      ))
    )
      throw new BadRequestException('Yêu cầu vừa thay đổi. Vui lòng thử lại.');
    return this.deliver(id, next, code);
  }

  async consume(
    id: string,
    code: string,
    sessionId: string,
    ip: string,
  ): Promise<PendingAuth> {
    await this.security.limit('otp-verify-ip', ip, 60, 60);
    const result = await this.redis.script(
      `
      local raw = redis.call('GET', KEYS[1])
      if not raw then return {0, ''} end
      local rec = cjson.decode(raw)
      if rec.binding ~= ARGV[1] then return {0, ''} end
      if rec.state ~= 'active' then return {2, ''} end
      if rec.digest == ARGV[2] and rec.payload.kind ~= 'noop-reset' then
        redis.call('DEL', KEYS[1]); return {1, cjson.encode(rec.payload)}
      end
      rec.attempts = rec.attempts - 1
      if rec.attempts <= 0 then redis.call('DEL', KEYS[1]); return {3, ''} end
      redis.call('SET', KEYS[1], cjson.encode(rec), 'KEEPTTL')
      return {0, ''}`,
      [this.key(id)],
      [this.security.hash(sessionId), this.security.hash(`${id}:${code}`)],
    );
    if (
      !Array.isArray(result) ||
      result[0] !== 1 ||
      typeof result[1] !== 'string'
    ) {
      const exhausted = Array.isArray(result) && result[0] === 3;
      throw new BadRequestException(
        exhausted
          ? 'Bạn đã nhập sai quá số lần cho phép. Vui lòng bắt đầu lại.'
          : 'OTP không đúng, đã hết hạn hoặc chưa sẵn sàng.',
      );
    }
    return JSON.parse(result[1]) as PendingAuth;
  }
}
