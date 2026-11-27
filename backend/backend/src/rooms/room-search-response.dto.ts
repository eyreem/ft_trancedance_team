import { ApiProperty } from "@nestjs/swagger";
import { RoomResponseDto } from "./room-response.dto.js";

export class RoomSearchResponseDto {
  @ApiProperty({ type: [RoomResponseDto] })
  items: RoomResponseDto[];

  @ApiProperty({ minimum: 0 })
  total: number;

  @ApiProperty({ minimum: 1, example: 1 })
  page: number;

  @ApiProperty({ minimum: 1, maximum: 100, example: 20 })
  pageSize: number;
}
