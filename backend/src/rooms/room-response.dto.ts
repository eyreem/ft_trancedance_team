import { ApiProperty } from "@nestjs/swagger";

export class RoomResponseDto {
  @ApiProperty({ type: [String], example: ["wifi"] })
  equipment!: string[];

  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ example: "Study Room A" })
  name!: string;

  @ApiProperty({ enum: ["study", "meeting"] })
  type!: "study" | "meeting";

  @ApiProperty({ minimum: 1, example: 6 })
  capacity!: number;

  @ApiProperty({ example: "First floor" })
  location!: string;

  @ApiProperty({ example: true })
  active!: boolean;
}
