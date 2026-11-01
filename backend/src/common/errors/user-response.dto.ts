// src/auth/dto/user-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ example: '0b7e...-uuid' }) id: string;
  @ApiProperty({ example: 'student@example.com' }) email: string;
  @ApiProperty({ enum: ['STUDENT'] }) role: string;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'SUSPENDED'] }) status: string;
  @ApiProperty({ example: '2026-11-01T18:00:00.000Z' }) createdAt: string;
}