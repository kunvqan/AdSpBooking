import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { BookingSlotDto } from './booking.dto.js';

export class QuoteRescheduleDto extends BookingSlotDto {
  @ValidateIf((dto: QuoteRescheduleDto) => dto.blockIds !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  blockIds?: number[];
}

export class ConfirmRescheduleDto extends QuoteRescheduleDto {
  @Matches(/^[a-f0-9]{64}$/)
  quoteHash!: string;
}
