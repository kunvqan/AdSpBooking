import { Body, Controller, Get, Patch, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('options')
  options() { return this.auth.options(); }

  @Post('register/start')
  registerStart(@Body() body: Record<string, unknown>, @Req() request: Request) { return this.auth.startRegistration(body, request.ip || 'unknown'); }

  @Post('register/confirm')
  registerConfirm(@Body() body: Record<string, unknown>, @Res({ passthrough: true }) response: Response) { return this.auth.confirmRegistration(body, response); }

  @Post('google')
  google(@Body() body: Record<string, unknown>, @Res({ passthrough: true }) response: Response) { return this.auth.google(body, response); }

  @Patch('profile')
  profile(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.auth.completeProfile(request, body); }

  @Post('email/start')
  emailStart(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.auth.startEmailVerification(request, body, request.ip || 'unknown'); }

  @Post('email/confirm')
  emailConfirm(@Req() request: Request, @Body() body: Record<string, unknown>) { return this.auth.confirmEmailVerification(request, body); }

  @Post('password/reset/start')
  resetStart(@Body() body: Record<string, unknown>, @Req() request: Request) { return this.auth.startReset(body, request.ip || 'unknown'); }

  @Post('password/reset/confirm')
  resetConfirm(@Body() body: Record<string, unknown>) { return this.auth.confirmReset(body); }

  @Post('login')
  login(@Body() body: Record<string, unknown>, @Req() request: Request, @Res({ passthrough: true }) response: Response) { return this.auth.login(body, response, request.ip || 'unknown'); }

  @Post('refresh')
  refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) { return this.auth.refresh(request, response); }

  @Post('logout')
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) { return this.auth.logout(request, response); }

  @Get('me')
  me(@Req() request: Request) { return this.auth.ownProfile(request); }
}
