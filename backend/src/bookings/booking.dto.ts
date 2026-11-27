import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  ValidateIf,
} from "class-validator";
import { PageQueryDto } from "../rooms/room-query.dto.js";

export class CreateBookingDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID()
  roomId!: string;

  @ApiProperty({
    format: "date-time",
    description: "A future full hour with Z or UTC offset",
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/i)
  startsAt!: string;
}

export class AvailabilityQueryDto {
  @ApiProperty({ example: "2026-11-20" })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class BookingQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ["study", "meeting"] })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(["study", "meeting"])
  type?: "study" | "meeting";

  @ApiPropertyOptional({ format: "uuid" })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID()
  roomId?: string;

  @ApiPropertyOptional({ description: "Admin-only filter", format: "uuid" })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ enum: ["confirmed", "cancelled"] })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(["confirmed", "cancelled"])
  status?: "confirmed" | "cancelled";

  @ApiPropertyOptional({
    enum: ["all", "upcoming", "past", "current"],
    default: "all",
  })
  @IsIn(["all", "upcoming", "past", "current"])
  period: "all" | "upcoming" | "past" | "current" = "all";

  @ApiPropertyOptional({ format: "date-time" })
  @ValidateIf((_, v) => v !== undefined)
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/i)
  from?: string;

  @ApiPropertyOptional({ format: "date-time" })
  @ValidateIf((_, v) => v !== undefined)
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/i)
  to?: string;
}
