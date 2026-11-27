import { Transform } from "class-transformer";
import {
  Equals,
  IsByteLength,
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class RegisterDto {
  @ApiProperty({ example: "Amina Example", maxLength: 120 })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: "student@example.com", maxLength: 254 })
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: "StrongPassword123!", minLength: 8, maxLength: 72 })
  @IsString()
  @MinLength(8)
  @IsByteLength(8, 72, {
    message: "password must be between 8 and 72 UTF-8 bytes",
  })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message:
      "password must contain lowercase, uppercase, number, and special character",
  })
  password: string;

  @ApiProperty({
    description: "Must be true to record acceptance of the current terms.",
    example: true,
  })
  @Equals(true)
  acceptedTerms: true;
}
