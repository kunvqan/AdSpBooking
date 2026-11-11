import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ChallengeDto,
  EmailDto,
  GoogleLoginDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyOtpDto,
  UpdateProfileDto,
  ChangePasswordDto,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guards.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Get('session') session(@Req() req: Request) {
    return this.auth.session(req);
  }
  @Get('me') me(@Req() req: Request) {
    return this.auth.session(req);
  }
  @Patch('profile')
  @UseGuards(AuthGuard)
  updateProfile(@Body() dto: UpdateProfileDto, @Req() req: Request) {
    return this.auth.updateProfile(dto, req);
  }
  @Post('change-password')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  changePassword(@Body() dto: ChangePasswordDto, @Req() req: Request) {
    return this.auth.changePassword(dto, req);
  }
  @Post('register') @HttpCode(200) register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ) {
    return this.auth.register(dto, req);
  }
  @Post('login') @HttpCode(200) login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ) {
    return this.auth.login(dto, req);
  }
  @Post('logout') @HttpCode(200) logout(@Req() req: Request) {
    return this.auth.logout(req);
  }
  @Post('forgot-password') @HttpCode(200) forgot(
    @Body() dto: EmailDto,
    @Req() req: Request,
  ) {
    return this.auth.forgot(dto.email, req);
  }
  @Post('otp/resend') @HttpCode(200) resend(
    @Body() dto: ChallengeDto,
    @Req() req: Request,
  ) {
    return this.auth.resend(dto.challengeId, req);
  }
  @Post('otp/verify') @HttpCode(200) verify(
    @Body() dto: VerifyOtpDto,
    @Req() req: Request,
  ) {
    return this.auth.verifyOtp(dto, req);
  }
  @Post('reset-password') @HttpCode(200) reset(
    @Body() dto: ResetPasswordDto,
    @Req() req: Request,
  ) {
    return this.auth.resetPassword(dto, req);
  }
  @Get('google/challenge') googleChallenge(@Req() req: Request) {
    return this.auth.googleChallenge(req);
  }
  @Post('google') @HttpCode(200) google(
    @Body() dto: GoogleLoginDto,
    @Req() req: Request,
  ) {
    return this.auth.googleLogin(dto, req);
  }
}
