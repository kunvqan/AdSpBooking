import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { normalizeEmail, normalizePhone } from './auth.types.js';

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100, { message: 'Họ tên cần từ 2 đến 100 ký tự.' })
  name!: string;
  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsEmail({}, { message: 'Email không hợp lệ.' })
  @MaxLength(254)
  email!: string;
  @Transform(({ value }: { value: unknown }) => normalizePhone(value))
  @IsString()
  @Matches(/^0[35789]\d{8}$/, {
    message: 'Số điện thoại Việt Nam không hợp lệ.',
  })
  phone!: string;
  @IsString()
  @Length(12, 128, { message: 'Mật khẩu cần từ 12 đến 128 ký tự.' })
  password!: string;
  @IsString() @Length(12, 128) confirmPassword!: string;
}

export class LoginDto {
  @IsIn(['email', 'phone']) method!: 'email' | 'phone';
  @IsString() @Length(1, 254) identifier!: string;
  @IsString() @Length(1, 128) password!: string;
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
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsString()
  @Matches(/^0[35789]\d{8}$/, {
    message: 'Số điện thoại Việt Nam không hợp lệ.',
  })
  phone!: string | null;
}

export class ChangePasswordDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsString()
  @Length(12, 128, { message: 'Mật khẩu mới cần từ 12 đến 128 ký tự.' })
  password!: string;
  @IsString() @Length(12, 128) confirmPassword!: string;
}

export class EmailDto {
  @Transform(({ value }: { value: unknown }) => normalizeEmail(value))
  @IsEmail({}, { message: 'Email không hợp lệ.' })
  @MaxLength(254)
  email!: string;
}

export class ChallengeDto {
  @IsString() @Matches(/^[a-f0-9]{48}$/) challengeId!: string;
}

export class VerifyOtpDto extends ChallengeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP phải gồm 6 chữ số.' })
  code!: string;
}

export class ResetPasswordDto {
  @IsString() @Matches(/^[a-f0-9]{48}$/) resetToken!: string;
  @IsString()
  @Length(12, 128, { message: 'Mật khẩu cần từ 12 đến 128 ký tự.' })
  password!: string;
  @IsString() @Length(12, 128) confirmPassword!: string;
}

export class GoogleLoginDto {
  @IsString() @MinLength(1) @MaxLength(8192) credential!: string;
  @IsString() @Matches(/^[a-f0-9]{48}$/) nonce!: string;
}
