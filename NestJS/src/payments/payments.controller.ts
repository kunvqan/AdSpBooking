import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthSessionService } from '../auth/services/auth-session.service.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';
import { positiveInteger } from '../venues/params.js';
import { PaymentsService } from './payments.service.js';
import {
  CreatePaymentDto,
  PaymentAccessDto,
  RecoverPaymentDto,
} from './payment.dto.js';

@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly sessions: AuthSessionService,
    private readonly security: AuthSecurityService,
  ) {}

  private async actor(req: Request) {
    const authenticated = Boolean(req.session.auth);
    const user = await this.sessions.current(req);
    if (authenticated && !user)
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      );
    return { user, sessionId: req.sessionID };
  }

  @Post('bookings/:id/payments')
  @HttpCode(200)
  async create(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: CreatePaymentDto,
  ) {
    await this.security.limit('payment-create-ip', req.ip ?? 'unknown', 20, 60);
    return this.payments.create(
      positiveInteger(id, 'Mã đơn'),
      await this.actor(req),
      dto,
      req.ip ?? '127.0.0.1',
    );
  }

  @Post('bookings/:id/payments/refresh')
  @HttpCode(200)
  async refresh(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: PaymentAccessDto,
  ) {
    await this.security.limit(
      'payment-refresh-ip',
      req.ip ?? 'unknown',
      20,
      60,
    );
    return this.payments.refresh(
      positiveInteger(id, 'Mã đơn'),
      await this.actor(req),
      dto.accessToken,
      req.ip ?? '127.0.0.1',
    );
  }

  @Post('payments/vnpay/recover')
  @HttpCode(200)
  async recover(@Req() req: Request, @Body() dto: RecoverPaymentDto) {
    await this.security.limit(
      'payment-recover-ip',
      req.ip ?? 'unknown',
      30,
      60,
    );
    return this.payments.recover(dto.returnToken, await this.actor(req));
  }

  @Get('payments/vnpay/result/:reference')
  async status(@Param('reference') reference: string, @Req() req: Request) {
    if (!/^ASB[a-f0-9]{32}$/.test(reference))
      throw new NotFoundException('Không tìm thấy giao dịch.');
    return this.payments.status(
      reference,
      await this.actor(req),
      req.get('x-booking-token'),
    );
  }

  @Get('payments/vnpay/ipn')
  ipn(@Req() req: Request) {
    // Public server-to-server callback: signature validation replaces browser session auth.
    return this.payments.ipn(req.originalUrl);
  }

  @Get('payments/vnpay/return')
  async browserReturn(@Req() req: Request, @Res() res: Response) {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.redirect(303, await this.payments.browserReturn(req.originalUrl));
  }
}
