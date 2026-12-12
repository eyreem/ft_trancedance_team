import { ErrorCode } from './error-codes.js';

export interface ErrorDetail {
  field: string;
  rule: string;
  message: string;
}

export interface ErrorResponse {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details: ErrorDetail[];
}