import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { AuthService, SESSION_COOKIE_NAME } from './auth.service.js';
import type { AuthenticatedUser } from './authorization.types.js';

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request);

    if (!token) {
      throw new AppException(
        401,
        ErrorCode.UNAUTHENTICATED,
        'Authentication required',
      );
    }

    request.user = await this.authService.getUserBySessionToken(token);
    return true;
  }
}

export function readSessionToken(request: Pick<Request, "headers">): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) {
    return undefined;
  }

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
  return cookie?.slice(SESSION_COOKIE_NAME.length + 1);
}
