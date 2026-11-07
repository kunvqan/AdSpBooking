import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { normalizeEmail, normalizePhone } from '../../auth/auth.types.js';

export class BookingSlotDto {
  @IsInt() @Min(1) @Max(2147483647) courtId!: number;
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsString() @Matches(/^\d{2}:\d{2}$/) from!: string;
}

export class QuoteBookingDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => BookingSlotDto)
  slots?: BookingSlotDto[];

  // Preserve the single-range API for existing callers; do not mix both formats.
  @ValidateIf((dto: QuoteBookingDto) => dto.slots === undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  courtId?: number;
  @ValidateIf((dto: QuoteBookingDto) => dto.slots === undefined)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
  @ValidateIf((dto: QuoteBookingDto) => dto.slots === undefined)
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  from?: string;
  @ValidateIf((dto: QuoteBookingDto) => dto.slots === undefined)
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  to?: string;
}

export class CreateBookingDto extends QuoteBookingDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100, { message: 'Họ tên liên hệ cần từ 2 đến 100 ký tự.' })
  contactName!: string;
  @Transform(({ value }: { value: unknown }) => normalizePhone(value))
  @IsString()
  @Matches(/^0[35789]\d{8}$/, {
    message: 'Số điện thoại liên hệ Việt Nam không hợp lệ.',
  })
  contactPhone!: string;
  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsEmail({}, { message: 'Email liên hệ không hợp lệ.' })
  @MaxLength(254)
  contactEmail!: string;
  @IsString() @Matches(/^[a-zA-Z0-9_-]{32,64}$/) requestKey!: string;
  @IsString() @Matches(/^[a-f0-9]{64}$/) quoteHash!: string;
}

export class ReleaseBookingDto {
  @IsOptional() @IsString() @Matches(/^[a-f0-9]{64}$/) accessToken?: string;
}
