import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { PrismaService } from '../prisma.service.js';
import type { CreateApiKeyDto } from './dto/create-api-key.dto.js';

const API_KEY_PREFIX = 'tk_live_';

export type ApiKeyMetadata = {
  id: string;
  name: string;
  scopes: string[];
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
};

@Injectable()
export class ApiKeysService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateApiKeyDto): Promise<ApiKeyMetadata & { key: string }> {
    const rawKey = `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date()) {
      throw new AppException(400, ErrorCode.VALIDATION_ERROR, 'Expiration must be in the future');
    }

    const apiKey = await this.prisma.apiKey.create({
      data: {
        name: dto.name,
        keyHash: this.hash(rawKey),
        scopes: [...new Set(dto.scopes)],
        expiresAt,
      },
    });
    return { ...this.toMetadata(apiKey), key: rawKey };
  }

  async list(): Promise<{ keys: ApiKeyMetadata[] }> {
    const keys = await this.prisma.apiKey.findMany({ orderBy: { createdAt: 'desc' } });
    return { keys: keys.map((key) => this.toMetadata(key)) };
  }

  async revoke(id: string): Promise<ApiKeyMetadata> {
    const result = await this.prisma.apiKey.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      const key = await this.prisma.apiKey.findUnique({ where: { id } });
      if (!key) {
        throw new AppException(404, ErrorCode.NOT_FOUND, 'API key not found');
      }
      return this.toMetadata(key);
    }
    return this.toMetadata(
      (await this.prisma.apiKey.findUniqueOrThrow({ where: { id } })),
    );
  }

  async authenticate(rawKey: string, requiredScopes: readonly string[]): Promise<ApiKeyMetadata> {
    if (!rawKey.startsWith(API_KEY_PREFIX)) {
      throw this.invalidKey();
    }
    const key = await this.prisma.apiKey.findUnique({ where: { keyHash: this.hash(rawKey) } });
    if (!key || key.revokedAt || (key.expiresAt && key.expiresAt <= new Date())) {
      throw this.invalidKey();
    }
    if (requiredScopes.some((scope) => !key.scopes.includes(scope))) {
      throw new AppException(403, ErrorCode.FORBIDDEN, 'API key lacks the required scope');
    }
    await this.prisma.apiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    });
    return this.toMetadata(key);
  }

  private hash(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }

  private invalidKey(): AppException {
    return new AppException(401, ErrorCode.API_KEY_INVALID, 'Invalid or inactive API key');
  }

  private toMetadata(key: {
    id: string; name: string; scopes: string[]; createdAt: Date;
    expiresAt: Date | null; revokedAt: Date | null; lastUsedAt: Date | null;
  }): ApiKeyMetadata {
    return {
      id: key.id,
      name: key.name,
      scopes: key.scopes,
      createdAt: key.createdAt.toISOString(),
      expiresAt: key.expiresAt?.toISOString() ?? null,
      revokedAt: key.revokedAt?.toISOString() ?? null,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
    };
  }
}
