import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsBoolean,
  IsOptional,
  IsString,
  IsEmail,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizePhone, normalizeEmail } from '../auth/auth.types.js';
import { VaiTro } from '../generated/prisma/client.js';

export class UpdateAccessDto {
  @IsOptional() @IsInt() @Min(1) @Max(2147483646) version?: number;
  @IsEnum(VaiTro) role!: VaiTro;
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  venueIds!: number[];
}

export class UpdateProfileDto {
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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && !value.trim()
      ? null
      : typeof value === 'string'
        ? value.trim()
        : value,
  )
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @Matches(/^\/api\/media\/images\/[a-f0-9-]{36}\.(jpg|png|webp)$/, {
    message: 'Đường dẫn ảnh đại diện không hợp lệ.',
  })
  avatarUrl?: string | null;
}
export class AdminUpdateProfileDto extends UpdateProfileDto {
  @IsInt() @Min(1) @Max(2147483646) version!: number;
}
export class AdminAccountVersionDto {
  @IsInt() @Min(1) @Max(2147483646) version!: number;
}
export class UpdateAccountStatusDto extends AdminAccountVersionDto {
  @IsBoolean() blocked!: boolean;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf(
    (dto: UpdateAccountStatusDto) => dto.blocked || dto.reason !== undefined,
  )
  @IsString()
  @Length(2, 500, { message: 'Lý do khóa cần từ 2 đến 500 ký tự.' })
  reason?: string;
}
export class DeleteAccountDto extends AdminAccountVersionDto {
  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsEmail()
  @MaxLength(254)
  confirmationEmail!: string;
}
