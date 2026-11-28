import { IsISO8601, IsUUID, IsOptional, Matches } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateBookingDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000" })
  @IsUUID()
  roomId!: string;

  @ApiProperty({ example: "2026-11-20T10:00:00.000Z", format: "date-time" })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/i)
  startTime!: string;

  @ApiPropertyOptional({
    description: "Optional check against the server-calculated end time",
    format: "date-time",
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/i)
  endTime?: string;
}
