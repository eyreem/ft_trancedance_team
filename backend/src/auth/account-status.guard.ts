import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { STATUS_KEY } from './decorators.js';
import type { AuthenticatedRequest } from './session.guard.js';
import type { UserStatus } from '@prisma/client';

@Injectable()
export class AccountStatusGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowedStatuses =
      this.reflector.getAllAndOverride<UserStatus[]>(STATUS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? ['APPROVED'];
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user || !allowedStatuses.includes(request.user.status)) {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        'Account status does not allow this operation',
      );
    }

    return true;
  }
}
