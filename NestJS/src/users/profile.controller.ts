import { Body, Controller, Patch, Req, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import type { Request } from 'express';
import { AuthGuard } from '../auth/guards/auth.guards.js';
import { PrismaService } from '../prisma/prisma.service.js';

class UpdateProfileDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100, { message: 'Họ tên cần từ 2 đến 100 ký tự.' })
  name!: string;
}

@Controller('users/me')
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(private readonly prisma: PrismaService) {}

  @Patch()
  async updateName(@Body() dto: UpdateProfileDto, @Req() req: Request) {
    const account = await this.prisma.taiKhoan.update({
      where: { maTaiKhoan: req.currentUser!.id },
      data: { hoTen: dto.name },
      select: { hoTen: true },
    });
    return { name: account.hoTen };
  }
}
