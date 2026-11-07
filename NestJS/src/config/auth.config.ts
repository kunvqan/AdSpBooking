import { registerAs } from '@nestjs/config';
import { booleanSetting, integerSetting, secretSetting } from './settings.js';

export const authConfig = registerAs('auth', () => ({
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? '',
  otp: {
    length: integerSetting('OTP_LENGTH', 6, 6, 6),
    ttlSeconds: integerSetting('OTP_TTL_SECONDS', 300, 60, 900),
    resendSeconds: integerSetting('OTP_RESEND_SECONDS', 60, 30, 300),
    maxAttempts: integerSetting('OTP_MAX_ATTEMPTS', 5, 1, 10),
    secret: secretSetting('OTP_SECRET'),
  },
  session: {
    secret: secretSetting('SESSION_SECRET'),
    ttlSeconds: integerSetting('SESSION_TTL_SECONDS', 86400, 300, 604800),
    cookieName: process.env.SESSION_COOKIE_NAME?.trim() || 'adspbooking.sid',
    secure: booleanSetting(
      'SESSION_COOKIE_SECURE',
      process.env.NODE_ENV === 'production',
    ),
  },
}));
