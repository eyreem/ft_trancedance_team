import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppException } from '../shared/errors/app.exception.js';
import { ErrorCode } from '../shared/errors/error-codes.js';
import { ApiKeysService } from './api-keys.service.js';
import { ApiKeyRateLimitService } from './api-key-rate-limit.service.js';

const API_KEY_SCOPES_KEY = 'api-key-scopes';
export const ApiKeyScopes = (...scopes: string[]) =>
  SetMetadata(API_KEY_SCOPES_KEY, scopes);
export type ApiKeyRequest = Partial<Request> & { apiKey?: string };

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeysService: ApiKeysService,
    private readonly rateLimitService: ApiKeyRateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { apiKey?: string }>();
    const authorization = request.headers.authorization;
    const [scheme, rawKey] = authorization?.split(' ') ?? [];
    const requiredScopes =
      this.reflector.getAllAndOverride<string[]>(API_KEY_SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const metadata = await this.apiKeysService.authenticate(
      scheme?.toLowerCase() === 'bearer' ? (rawKey ?? '') : '',
      requiredScopes,
    );
    request.apiKey = metadata.id;
    const response = context.switchToHttp().getResponse<Response>();
    const rateLimit = await this.rateLimitService.consume(metadata.id);
    response.setHeader('X-RateLimit-Limit', rateLimit.limit);
    response.setHeader('X-RateLimit-Remaining', rateLimit.remaining);
    response.setHeader('Retry-After', rateLimit.retryAfterSeconds);
    if (rateLimit.exceeded) {
      throw new AppException(
        429,
        ErrorCode.RATE_LIMIT_EXCEEDED,
        'Too many requests',
      );
    }
    return true;
  }
}
