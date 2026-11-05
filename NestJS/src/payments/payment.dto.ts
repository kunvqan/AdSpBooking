import { Equals, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export class CreatePaymentDto {
  @Equals('VNPAY') provider!: 'VNPAY';
  @IsUUID('4') requestKey!: string;
  @IsOptional() @IsString() @Matches(/^[a-f0-9]{64}$/) accessToken?: string;
}

export class PaymentAccessDto {
  @IsOptional() @IsString() @Matches(/^[a-f0-9]{64}$/) accessToken?: string;
}

export class RecoverPaymentDto {
  @IsString() @Matches(/^[a-f0-9]{64,2048}$/) returnToken!: string;
}
