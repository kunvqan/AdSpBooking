import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  Max,
  Min,
} from 'class-validator';
import { VaiTro } from '../generated/prisma/client.js';

export class UpdateAccessDto {
  @IsEnum(VaiTro) role!: VaiTro;
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  venueIds!: number[];
}
