import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserResponseDto } from '../../common/errors/user-response.dto.js';

export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  users!: UserResponseDto[];
  @ApiPropertyOptional() total?: number;
  @ApiPropertyOptional() page?: number;
  @ApiPropertyOptional() pageSize?: number;
}
