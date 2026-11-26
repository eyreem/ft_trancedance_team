import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { PrismaService } from '../prisma.service.js';
import { recordAudit } from '../common/audit-log.js';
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

  async create(dto: CreateApiKeyDto, actorId: string): Promise<ApiKeyMetadata & { key: string }> {
    const rawKey = `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date()) {
      throw new AppException(400, ErrorCode.VALIDATION_ERROR, 'Expiration must be in the future');
    }

    const apiKey = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.apiKey.create({
        data: { name: dto.name, keyHash: this.hash(rawKey), scopes: [...new Set(dto.scopes)], expiresAt },
      });
      await recordAudit(transaction, {
        actorId, action: 'api_key.created', targetType: 'api_key', targetId: created.id,
        after: { name: created.name, scopes: created.scopes, expiresAt: created.expiresAt?.toISOString() ?? null },
      });
      return created;
    });
    return { ...this.toMetadata(apiKey), key: rawKey };
  }

  async list(): Promise<{ keys: ApiKeyMetadata[] }> {
    const keys = await this.prisma.apiKey.findMany({ orderBy: { createdAt: 'desc' } });
    return { keys: keys.map((key) => this.toMetadata(key)) };
  }

  async revoke(id: string, actorId: string): Promise<ApiKeyMetadata> {
    const result = await this.prisma.$transaction(async (transaction) => {
      const target = await transaction.apiKey.findUnique({ where: { id } });
      if (!target) throw new AppException(404, ErrorCode.NOT_FOUND, 'API key not found');
      if (target.revokedAt) return target;
      const updated = await transaction.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });
      await recordAudit(transaction, {
        actorId, action: 'api_key.revoked', targetType: 'api_key', targetId: id,
        before: { name: target.name, scopes: target.scopes, revokedAt: null },
        after: { name: updated.name, scopes: updated.scopes, revokedAt: updated.revokedAt?.toISOString() ?? null },
      });
      return updated;
    });
    return this.toMetadata(result);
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
