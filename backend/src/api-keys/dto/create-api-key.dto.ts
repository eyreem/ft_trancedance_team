import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayNotEmpty,
  IsArray,
  IsISO8601,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from "class-validator";
import { API_KEY_SCOPES, type ApiKeyScope } from "../api-key-scopes.js";

export class CreateApiKeyDto {
  @ApiProperty({
    description: "Human-readable label for the key.",
    example: "Campus integration",
  })
  @IsString()
  @Length(1, 100)
  name!: string;

  @ApiProperty({
    description:
      "Permissions granted to this key. The raw key is returned only once.",
    enum: API_KEY_SCOPES,
    isArray: true,
    example: ["rooms:read"],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(API_KEY_SCOPES, { each: true })
  scopes!: ApiKeyScope[];

  @ApiPropertyOptional({
    description:
      "Required for booking scopes: ID of the approved student represented by this key.",
    format: "uuid",
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: "Optional ISO 8601 expiration time; must be in the future.",
    type: String,
    format: "date-time",
    example: "2027-01-01T00:00:00.000Z",
  })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}
