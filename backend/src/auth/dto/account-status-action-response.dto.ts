import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '@prisma/client';

export class AccountStatusActionResponseDto {
  @ApiProperty({ example: '0b7e...-uuid' })
  id: string;

  @ApiProperty({ enum: UserStatus, example: UserStatus.APPROVED })
  status: UserStatus;

  @ApiProperty({ example: 'Account approved successfully' })
  message: string;
}
