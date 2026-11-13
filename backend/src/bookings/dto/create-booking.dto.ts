import { IsISO8601, IsUUID } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateBookingDto {
  @ApiProperty({ example: "550e8400-e29b-41d4-a716-446655440000" })
  @IsUUID()
  roomId!: string;

  @ApiProperty({ example: "2026-11-20T10:00:00.000Z", format: "date-time" })
  @IsISO8601()
  startTime!: string;

  @ApiProperty({ example: "2026-11-20T11:00:00.000Z", format: "date-time" })
  @IsISO8601()
  endTime!: string;
}
