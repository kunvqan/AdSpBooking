import {
  BadRequestException,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/guards/auth.guards.js';
import { AuthSecurityService } from '../auth/services/auth-security.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';

const directory = fileURLToPath(new URL('../../uploads/', import.meta.url));
type ImageFile = { buffer: Buffer; size: number };

@Controller('media/images')
class MediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly security: AuthSecurityService,
  ) {}
  @Post()
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  async upload(
    @UploadedFile() file: ImageFile | undefined,
    @Req() req: Request,
  ) {
    await this.security.limit(
      'venue-image-user',
      String(req.currentUser!.id),
      30,
      3600,
    );
    if (!file?.buffer || file.size === 0)
      throw new BadRequestException(
        'Vui lòng chọn ảnh JPEG, PNG hoặc WebP, tối đa 5 MB.',
      );
    const data = file.buffer;
    const extension = data
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ? 'png'
      : data[0] === 255 && data[1] === 216 && data[2] === 255
        ? 'jpg'
        : data.toString('ascii', 0, 4) === 'RIFF' &&
            data.toString('ascii', 8, 12) === 'WEBP'
          ? 'webp'
          : null;
    if (!extension)
      throw new BadRequestException(
        'Nội dung tệp không phải ảnh JPEG, PNG hoặc WebP được hỗ trợ.',
      );
    await mkdir(directory, { recursive: true });
    const key = `${randomUUID()}.${extension}`;
    const path = join(directory, key);
    await writeFile(path, data, { flag: 'wx' });
    try {
      const image = await this.prisma.anhCumSan.create({
        data: {
          maNguoiTai: req.currentUser!.id,
          tenTep: key,
          duongDan: `/api/media/images/${key}`,
        },
      });
      return { id: image.maAnh, url: image.duongDan };
    } catch (error) {
      await unlink(path).catch(() => {});
      throw error;
    }
  }
  @Get(':key')
  async image(@Param('key') key: string, @Res() res: Response) {
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key))
      throw new NotFoundException('Không tìm thấy ảnh.');
    try {
      await access(join(directory, key));
    } catch {
      throw new NotFoundException('Không tìm thấy ảnh.');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(key, { root: directory });
  }
}
@Module({ imports: [AuthModule, PrismaModule], controllers: [MediaController] })
export class MediaModule {}
