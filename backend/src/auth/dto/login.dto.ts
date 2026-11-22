import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsByteLength, IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'student@example.com' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'StrongPassword123!', minLength: 1, maxLength: 72 })
  @IsString()
  @MinLength(1)
  @IsByteLength(1, 72, {
    message: 'password must not exceed 72 UTF-8 bytes',
  })
  password: string;
}
