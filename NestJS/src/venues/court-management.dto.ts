import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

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
