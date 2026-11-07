import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { authConfig } from '../../config/auth.config.js';

export type GoogleIdentity = {
  googleId: string;
  email: string;
  name: string;
  emailAuthoritative: boolean;
};

@Injectable()
export class GoogleIdentityService {
  private readonly client = new OAuth2Client();

  constructor(
    @Inject(authConfig.KEY)
    private readonly settings: ConfigType<typeof authConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.settings.googleClientId);
  }

  // The login endpoint supplies a one-time nonce from its server-side
  // challenge and consumes that challenge before creating/linking an account.
  async verify(
    credential: string,
    expectedNonce: string,
  ): Promise<GoogleIdentity> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Đăng nhập Google chưa được cấu hình.',
      );
    }
    if (!credential || !expectedNonce)
      throw new UnauthorizedException('Yêu cầu đăng nhập Google không hợp lệ.');
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: credential,
        audience: this.settings.googleClientId,
      });
      const payload = ticket.getPayload();
      if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true ||
        payload.nonce !== expectedNonce
      ) {
        throw new Error('Invalid Google identity.');
      }
      const email = payload.email.trim().toLowerCase();
      return {
        googleId: payload.sub,
        email,
        name: payload.name?.trim() || email,
        emailAuthoritative: email.endsWith('@gmail.com') || Boolean(payload.hd),
      };
    } catch {
      throw new UnauthorizedException(
        'Không thể xác thực tài khoản Google. Vui lòng đăng nhập lại.',
      );
    }
  }
}
