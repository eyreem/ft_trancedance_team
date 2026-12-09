import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class RoomResponseDto {
  @ApiProperty({ type: [String], example: ["wifi", "power"] })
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

  @ApiProperty({ type: [Number], example: [8, 9, 10, 14, 15] })
  availableHours!: number[];

  @ApiPropertyOptional({ type: String, nullable: true, description: "Latest room photo path, or null" })
  imageUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: "Room instructions PDF path, or null" })
  pdfUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  pdfName?: string | null;
}
