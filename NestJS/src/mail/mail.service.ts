import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { isEmail } from 'class-validator';
import nodemailer from 'nodemailer';
import { authConfig } from '../config/auth.config.js';
import { mailConfig } from '../config/mail.config.js';

export type OtpPurpose = 'register' | 'reset-password' | 'link-google';

const subjects: Record<OtpPurpose, string> = {
  register: 'Xác thực đăng ký AdSpBooking',
  'reset-password': 'Đặt lại mật khẩu AdSpBooking',
  'link-google': 'Liên kết Google với AdSpBooking',
};

@Injectable()
export class MailService {
  constructor(
    @Inject(mailConfig.KEY)
    private readonly mail: ConfigType<typeof mailConfig>,
    @Inject(authConfig.KEY)
    private readonly auth: ConfigType<typeof authConfig>,
  ) {}

  isConfigured(): boolean {
    return Boolean(
      this.mail.host &&
      this.mail.user &&
      this.mail.password &&
      isEmail(this.mail.from),
    );
  }

  // This transport sends an existing OTP. Creation, attempts and consumption
  // belong to the registration/reset flow, which is implemented separately.
  async sendOtp(to: string, otp: string, purpose: OtpPurpose): Promise<void> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Email chưa được cấu hình. Vui lòng điền thông tin SMTP.',
      );
    }
    if (
      !isEmail(to) ||
      !new RegExp(`^\\d{${this.auth.otp.length}}$`).test(otp)
    ) {
      throw new BadRequestException('Email hoặc mã OTP không hợp lệ.');
    }
    const transporter = nodemailer.createTransport({
      host: this.mail.host,
      port: this.mail.port,
      secure: this.mail.secure,
      requireTLS: !this.mail.secure,
      auth: { user: this.mail.user, pass: this.mail.password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      logger: false,
      debug: false,
    });
    try {
      const result = await transporter.sendMail({
        from: { name: 'AdSpBooking', address: this.mail.from },
        to,
        subject: subjects[purpose],
        text: `Mã xác thực AdSpBooking của bạn là: ${otp}\n\nMã có hiệu lực trong ${this.auth.otp.ttlSeconds / 60} phút và chỉ sử dụng một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
      });
      if (result.accepted.length === 0)
        throw new Error('SMTP did not accept the recipient.');
    } catch {
      // Do not expose SMTP credentials, message bodies or OTPs in API errors/logs.
      throw new ServiceUnavailableException(
        'Chưa thể gửi email xác thực. Vui lòng thử lại sau.',
      );
    } finally {
      transporter.close();
    }
  }
}
