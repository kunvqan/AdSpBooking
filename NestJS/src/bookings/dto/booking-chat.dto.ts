import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class SendBookingMessageDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 1000, { message: 'Nhập tin nhắn từ 1 đến 1000 ký tự.' })
  text!: string;
}
