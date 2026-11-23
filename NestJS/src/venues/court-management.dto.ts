import { Transform } from 'class-transformer';
import {
  IsIn,
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNumber,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { normalizePhone } from '../auth/auth.types.js';

const courtStatuses = ['ACTIVE', 'MAINTENANCE', 'INACTIVE'] as const;
const trimName = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCourtDto {
  @Transform(trimName)
  @IsString()
  @Length(1, 50, { message: 'Tên sân phải có từ 1 đến 50 ký tự.' })
  name!: string;
}

export class UpdateCourtDto {
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @Transform(trimName)
  @IsString()
  @Length(1, 50, { message: 'Tên sân phải có từ 1 đến 50 ký tự.' })
  name?: string;

  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsIn(courtStatuses, { message: 'Trạng thái sân không hợp lệ.' })
  status?: (typeof courtStatuses)[number];
}

export class SaveCourtPriceDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  weekday?: number | null;

  @IsOptional()
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/, {
    message: 'Ngày phải có định dạng YYYY-MM-DD.',
  })
  date?: string | null;

  @IsString()
  from!: string;

  @IsString()
  to!: string;

  @Matches(/^[1-9]\d{0,9}$/, {
    message: 'Giá mỗi giờ phải là số nguyên dương theo đơn vị đồng.',
  })
  hourlyRate!: string;
}

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
export class VenueProfileDto {
  @Transform(trimmed) @IsString() @Length(2, 150) name!: string;
  @Transform(trimmed) @IsString() @Length(5, 255) address!: string;
  @Transform(({ value }: { value: unknown }) => normalizePhone(value))
  @Matches(/^0[35789]\d{8}$/, {
    message: 'Số điện thoại liên hệ không hợp lệ.',
  })
  phone!: string;
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  longitude?: number | null;
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  latitude?: number | null;
}
export class OwnerApplicationDto extends VenueProfileDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  imageIds!: number[];
}
export class UpdateVenueProfileDto extends VenueProfileDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  imageIds?: number[];
}
export class ApplicationVersionDto {
  @IsInt() @Min(1) @Max(2147483646) version!: number;
}
export class UpdateOwnerApplicationDto extends OwnerApplicationDto {
  @IsInt() @Min(1) @Max(2147483646) version!: number;
}
export class ReviewOwnerApplicationDto extends ApplicationVersionDto {
  @IsIn(['APPROVED', 'REJECTED', 'NEEDS_CHANGES']) decision!:
    'APPROVED' | 'REJECTED' | 'NEEDS_CHANGES';
  @IsOptional() @Transform(trimmed) @IsString() @Length(2, 2000) note?: string;
}
export class PublishVenueDto {
  @IsBoolean() published!: boolean;
}
