import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AppException } from '../shared/errors/app.exception.js';
import { ErrorCode } from '../shared/errors/error-codes.js';
import type { AuthenticatedRequest } from './session.guard.js';

@Injectable()
export class AccountStatusGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user || request.user.status !== 'APPROVED') {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        'Account status does not allow this operation',
      );
    }

    return true;
  }
}
