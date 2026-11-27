import { ApiPropertyOptional } from "@nestjs/swagger";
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
  ValidateIf,
} from "class-validator";
import { UserRole } from "@prisma/client";

export class UpdateAdminUserDto {
  @ApiPropertyOptional({ example: "Amina Example", maxLength: 120 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: "new-email@example.com" })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    example: "NewStrongPassword123!",
    minLength: 8,
    maxLength: 72,
  })
  @IsOptional()
  @IsString()
  @IsByteLength(8, 72, {
    message: "password must be between 8 and 72 UTF-8 bytes",
  })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message:
      "password must contain lowercase, uppercase, number, and special character",
  })
  password?: string;
}
