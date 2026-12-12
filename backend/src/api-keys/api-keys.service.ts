import { Injectable } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { AppException } from "../shared/errors/app.exception.js";
import { ErrorCode } from "../shared/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateApiKeyDto } from "./dto/create-api-key.dto.js";

const API_KEY_PREFIX = "tk_live_";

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    dto: CreateApiKeyDto,
  ): Promise<ApiKeyMetadata & { key: string }> {
    const rawKey = `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date())
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "Expiration must be in the future",
      );
    const result = await this.prisma.$transaction(async (tx) => {
      const key = await tx.apiKey.create({
        data: {
          name: dto.name,
          keyHash: this.hash(rawKey),
          scopes: [...new Set(dto.scopes)],
          expiresAt,
        },
      });
      const recipients = await this.notifications.notifyStaff(tx, {
        type: "api-key.created",
        data: { keyName: key.name },
      });
      return { key, recipients };
    });
    this.notifications.publishFor(result.recipients);
    return { ...this.toMetadata(result.key), key: rawKey };
  }

  async list(): Promise<{ keys: ApiKeyMetadata[] }> {
    const keys = await this.prisma.apiKey.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { keys: keys.map((key) => this.toMetadata(key)) };
  }

  async revoke(id: string): Promise<ApiKeyMetadata> {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "ApiKey" WHERE "id" = ${id} FOR UPDATE`;
      const target = await tx.apiKey.findUnique({ where: { id } });
      if (!target)
        throw new AppException(404, ErrorCode.NOT_FOUND, "API key not found");
      if (target.revokedAt) return { key: target, recipients: [] };
      const key = await tx.apiKey.update({
        where: { id },
        data: { revokedAt: new Date() },
      });
      const recipients = await this.notifications.notifyStaff(tx, {
        type: "api-key.revoked",
        data: { keyName: key.name },
      });
      return { key, recipients };
    });
    this.notifications.publishFor(result.recipients);
    return this.toMetadata(result.key);
  }

  async authenticate(
    rawKey: string,
    requiredScopes: readonly string[],
  ): Promise<ApiKeyMetadata> {
    if (!rawKey.startsWith(API_KEY_PREFIX)) throw this.invalidKey();
    const key = await this.prisma.apiKey.findUnique({
      where: { keyHash: this.hash(rawKey) },
    });
    if (!key || key.revokedAt || (key.expiresAt && key.expiresAt <= new Date()))
      throw this.invalidKey();
    if (requiredScopes.some((scope) => !key.scopes.includes(scope))) {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "API key lacks the required scope",
      );
    }
    await this.prisma.apiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() },
    });
    return this.toMetadata(key);
  }

  private hash(key: string) {
    return createHash("sha256").update(key).digest("hex");
  }
  private invalidKey() {
    return new AppException(
      401,
      ErrorCode.API_KEY_INVALID,
      "Invalid or inactive API key",
    );
  }

  private toMetadata(key: {
    id: string;
    name: string;
    scopes: string[];
    createdAt: Date;
    expiresAt: Date | null;
    revokedAt: Date | null;
    lastUsedAt: Date | null;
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
