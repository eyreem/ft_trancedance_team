import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppException } from '../shared/errors/app.exception.js';
import { ErrorCode } from '../shared/errors/error-codes.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './authorization.types.js';
import {
  clearSessionCookie,
  readSessionToken,
  setSessionCookie,
} from './session-cookie.js';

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

    const response = context.switchToHttp().getResponse<Response>();
    try {
      request.user = await this.authService.getUserBySessionToken(token);
      setSessionCookie(response, token);
    } catch (error) {
      if (error instanceof AppException && error.getStatus() === 401) {
        clearSessionCookie(response);
      }
      throw error;
    }
    return true;
  }
}
