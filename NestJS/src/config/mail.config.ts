import { registerAs } from '@nestjs/config';
import { booleanSetting, integerSetting } from './settings.js';

export const mailConfig = registerAs('mail', () => {
  const mode = process.env.EMAIL_MODE?.trim() || 'smtp';
  if (mode !== 'smtp') throw new Error('EMAIL_MODE hiện chỉ hỗ trợ smtp.');
  return {
    mode,
    host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
    port: integerSetting('SMTP_PORT', 465, 1, 65535),
    secure: booleanSetting('SMTP_SECURE', true),
    user: process.env.SMTP_USER?.trim() ?? '',
    password: process.env.SMTP_PASSWORD ?? '',
    from: process.env.SMTP_FROM?.trim() ?? '',
  };
});
