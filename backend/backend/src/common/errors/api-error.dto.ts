import { ApiProperty } from '@nestjs/swagger';
import { ErrorCode } from './error-codes.js';

export class ApiErrorDetailDto {
  @ApiProperty({ example: 'email' }) field: string;
  @ApiProperty({ example: 'isEmail' }) rule: string;
  @ApiProperty({ example: 'email must be an email' }) message: string;
}

export class ApiErrorDto {
  @ApiProperty({ example: 400 }) statusCode: number;
  @ApiProperty({ enum: Object.values(ErrorCode), example: 'VALIDATION_ERROR' })
  code: string;
  @ApiProperty({ example: 'Validation failed' }) message: string;
  @ApiProperty({ type: [ApiErrorDetailDto] }) details: ApiErrorDetailDto[];
}