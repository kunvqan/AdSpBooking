import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';

export class ChatAccessDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  accessToken?: string;
}

export class StartChatDto {
  @IsUUID('4')
  requestKey!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  guestName?: string;
}

export class SendChatDto extends ChatAccessDto {
  @IsUUID('4')
  requestKey!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 1000)
  text!: string;
}
