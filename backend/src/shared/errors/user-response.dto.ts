import { UserRole } from "@prisma/client";
import { ApiProperty } from "@nestjs/swagger";

export class UserResponseDto {
  @ApiProperty({ example: "0b7e...-uuid" })
  id: string;
  @ApiProperty({ example: "Amina Example", maxLength: 120 })
  name: string;
  @ApiProperty({ example: "student@example.com" })
  email: string;
  @ApiProperty({ enum: UserRole })
  role: UserRole;
  @ApiProperty({ enum: ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] })
  status: string;
  @ApiProperty({ example: false })
  isPrimaryAdmin: boolean;
  @ApiProperty({ example: "2026-11-01T18:00:00.000Z" }) createdAt: string;
}
