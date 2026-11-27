import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole, UserStatus } from '@prisma/client';
import type { Request } from 'express';
import type { AuthenticatedUser } from './authorization.types.js';

export const ROLES_KEY = 'roles';
export const STATUS_KEY = 'statuses';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
export const AccountStatuses = (...statuses: UserStatus[]) =>
  SetMetadata(STATUS_KEY, statuses);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    return request.user as AuthenticatedUser;
  },
);
