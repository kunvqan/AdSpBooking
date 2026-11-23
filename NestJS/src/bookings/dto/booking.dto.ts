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
  ArrayUnique,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { normalizeEmail, normalizePhone } from '../../auth/auth.types.js';
import {
  RECURRING_MAX_DAYS,
  RECURRING_MIN_DAYS,
} from '../scheduling/booking-time.js';

export class BookingSlotDto {
  @IsInt() @Min(1) @Max(2147483647) courtId!: number;
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsString() @Matches(/^\d{2}:\d{2}$/) from!: string;
}

export class QuoteBookingDto {
  @IsOptional()
  @IsInt()
  @Min(RECURRING_MIN_DAYS, {
    message: 'Lịch cố định cần ít nhất 30 ngày liên tiếp.',
  })
  @Max(RECURRING_MAX_DAYS, {
    message: 'Mỗi lịch cố định được đặt tối đa 90 ngày.',
  })
  recurringDays?: number;

  @ValidateIf((dto: QuoteBookingDto) => dto.weekdays !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekdays?: number[];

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
  @Transform(({ value }: { value: unknown }) => {
    const email = normalizeEmail(value);
    return email === '' ? undefined : email;
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email liên hệ không hợp lệ.' })
  @MaxLength(254)
  contactEmail?: string | null;
  @IsString() @Matches(/^[a-zA-Z0-9_-]{32,64}$/) requestKey!: string;
  @IsString() @Matches(/^[a-f0-9]{64}$/) quoteHash!: string;
}

export class ReleaseBookingDto {
  @IsOptional() @IsString() @Matches(/^[a-f0-9]{64}$/) accessToken?: string;
}
