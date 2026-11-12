import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../common/errors/user-response.dto.js';

export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  users: UserResponseDto[];
}
