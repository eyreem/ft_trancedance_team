import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ApiKeysService } from './api-keys.service.js';

export const API_KEY_SCOPES_KEY = 'api-key-scopes';
export const ApiKeyScopes = (...scopes: string[]) => SetMetadata(API_KEY_SCOPES_KEY, scopes);
export type ApiKeyRequest = Request & { apiKey?: string };

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeysService: ApiKeysService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ApiKeyRequest>();
    const authorization = request.headers.authorization;
    const [scheme, rawKey] = authorization?.split(' ') ?? [];
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(
      API_KEY_SCOPES_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? [];
    const metadata = await this.apiKeysService.authenticate(
      scheme?.toLowerCase() === 'bearer' ? rawKey ?? '' : '',
      requiredScopes,
    );
    request.apiKey = metadata.id;
    return true;
  }
}
