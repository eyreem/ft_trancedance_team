import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import type { BookingStatus } from "@prisma/client";
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
} from "class-validator";
import { PageQueryDto } from "../../rooms/room-query.dto.js";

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

export class BookingLimitsDto {
  @ApiProperty({ example: 1, description: "Bookings per day for each room type" })
  @IsInt()
  @Min(1)
  @Max(10)
  daily!: number;

  @ApiProperty({ example: 3, description: "Bookings per week for each room type" })
  @IsInt()
  @Min(1)
  @Max(50)
  weekly!: number;
}

export class BookingUsageQueryDto {
  @ApiPropertyOptional({ description: "Admin-only student ID", format: "uuid" })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  userId?: string;
}

export class AvailabilityQueryDto extends BookingUsageQueryDto {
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

  @ApiPropertyOptional({ type: String, description: "Comma-separated booking statuses" })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => typeof value === "string" ? value.split(",") : value)
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(["confirmed", "cancelled"], { each: true })
  statuses?: BookingStatus[];

  @ApiPropertyOptional({ enum: ["asc", "desc"], default: "asc" })
  @IsIn(["asc", "desc"])
  order: "asc" | "desc" = "asc";

  @ApiPropertyOptional({
    enum: ["all", "upcoming", "past", "current", "active", "activity"],
    default: "all",
  })
  @IsIn(["all", "upcoming", "past", "current", "active", "activity"])
  period: "all" | "upcoming" | "past" | "current" | "active" | "activity" = "all";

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
