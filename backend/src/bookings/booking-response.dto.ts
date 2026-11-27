import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BookingStatus } from "@prisma/client";
import { RoomResponseDto } from "../rooms/room-response.dto.js";

export class BookingResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  userId: string | null;

  @ApiProperty({ format: "uuid" })
  roomId: string;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  apiKeyId: string | null;

  @ApiProperty({ format: "date-time" })
  startsAt: Date;

  @ApiProperty({ format: "date-time" })
  endsAt: Date;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  startTime: Date | null;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  endTime: Date | null;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty({ format: "date-time" })
  createdAt: Date;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  cancelledAt: Date | null;
}

export class BookingWithRoomResponseDto extends BookingResponseDto {
  @ApiProperty({ type: RoomResponseDto })
  room: RoomResponseDto;
}

export class BookingListResponseDto {
  @ApiProperty({ type: [BookingWithRoomResponseDto] })
  items: BookingWithRoomResponseDto[];

  @ApiProperty({ minimum: 0 })
  total: number;

  @ApiProperty({ minimum: 1, example: 1 })
  page: number;

  @ApiProperty({ minimum: 1, maximum: 100, example: 20 })
  pageSize: number;
}
