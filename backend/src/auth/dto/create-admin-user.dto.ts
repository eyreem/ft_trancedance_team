import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsByteLength,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
} from "class-validator";
import { UserRole } from "@prisma/client";

export class CreateAdminUserDto {
  @ApiProperty({ example: "Amina Example", maxLength: 120 })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: "student@example.com" })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @ApiProperty({ example: "StrongPassword123!", minLength: 8, maxLength: 72 })
  @IsString()
  @IsByteLength(8, 72, {
    message: "password must be between 8 and 72 UTF-8 bytes",
  })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message:
      "password must contain lowercase, uppercase, number, and special character",
  })
  password: string;

  @ApiPropertyOptional({ enum: [UserRole.STUDENT, UserRole.MODERATOR], default: UserRole.STUDENT })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
