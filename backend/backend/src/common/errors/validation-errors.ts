import { ValidationError } from 'class-validator';
import { ErrorDetail } from './error-response.js';

export function toValidationDetails(errors: ValidationError[]): ErrorDetail[] {
  return errors.flatMap((e) =>
    Object.entries(e.constraints ?? {}).map(([rule, message]) => ({
      field: e.property,
      rule,
      message,
    })),
  );
}