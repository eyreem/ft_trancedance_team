import { HttpException } from '@nestjs/common';
import { ErrorCode } from './error-codes.js';
import { ErrorDetail } from './error-response.js';

export class AppException extends HttpException {
  constructor(
    status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details: ErrorDetail[] = [],
    public readonly retryAfterSeconds?: number,
  ) {
    super(message, status);
  }
}