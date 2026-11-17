import {
  Body,
  ConflictException,
  Controller,
  HttpException,
  Patch,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches, ValidateIf } from 'class-validator';
import type { Request } from 'express';
import { AuthGuard } from '../auth/guards/auth.guards.js';
import { normalizePhone } from '../auth/auth.types.js';
import { AuthSessionService } from '../auth/services/auth-session.service.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

class UpdateProfileDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100, { message: 'Họ tên cần từ 2 đến 100 ký tự.' })
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && !value.trim() ? null : normalizePhone(value),
  )
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @Matches(/^0[35789]\d{8}$/, {
    message: 'Số điện thoại Việt Nam không hợp lệ.',
  })
  phone?: string | null;
}

@Controller('users/me')
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: AuthSessionService,
    private readonly security: AuthSecurityService,
  ) {}

  @Patch()
  async updateProfile(@Body() dto: UpdateProfileDto, @Req() req: Request) {
    const identity = req.session.auth!;
    await this.security.limit('profile-user', String(identity.userId), 20, 60);
    try {
      const result = await this.prisma.taiKhoan.updateMany({
        where: {
          maTaiKhoan: identity.userId,
          phienBanXacThuc: identity.version,
        },
        data: { hoTen: dto.name, soDienThoai: dto.phone },
      });
      if (result.count !== 1)
        throw new UnauthorizedException(
          'Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.',
        );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Số điện thoại đã được tài khoản khác sử dụng.',
        );
      throw new ServiceUnavailableException(
        'Chưa thể cập nhật thông tin cá nhân. Vui lòng thử lại sau.',
      );
    }
    const session = await this.sessions.info(req);
    if (!session.user)
      throw new UnauthorizedException(
        'Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.',
      );
    return { name: session.user.name, phone: session.user.phone, session };
  }
}
