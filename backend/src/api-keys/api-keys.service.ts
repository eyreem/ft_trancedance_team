import { Injectable } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import { recordAudit } from "../common/audit-log.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateApiKeyDto } from "./dto/create-api-key.dto.js";

const API_KEY_PREFIX = "tk_live_";

export type ApiKeyMetadata = {
  id: string;
  name: string;
  scopes: string[];
  userId: string | null;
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
    actorId: string,
  ): Promise<ApiKeyMetadata & { key: string }> {
    if (
      dto.scopes.some((scope) => scope.startsWith("bookings:")) &&
      !dto.userId
    ) {
      throw new AppException(
        400,
        ErrorCode.STUDENT_IDENTITY_REQUIRED,
        "Choose an approved student for a key with booking permissions",
      );
    }
    const rawKey = `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date())
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "Expiration must be in the future",
      );
    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.userId) {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${dto.userId} FOR NO KEY UPDATE`;
        const student = await tx.user.findUnique({ where: { id: dto.userId } });
        if (
          !student ||
          student.role !== "STUDENT" ||
          student.status !== "APPROVED"
        ) {
          throw new AppException(
            400,
            ErrorCode.STUDENT_IDENTITY_REQUIRED,
            "The selected account must be an approved student",
          );
        }
      }
      const key = await tx.apiKey.create({
        data: {
          name: dto.name,
          keyHash: this.hash(rawKey),
          scopes: [...new Set(dto.scopes)],
          userId: dto.userId,
          expiresAt,
        },
      });
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "API key created",
        `An administrator created the API key ${key.name}.`,
        {
          type: "api-key.created",
          targetType: "api-key",
          targetId: key.id,
          data: { keyName: key.name },
        },
        actorId,
      );
      await recordAudit(tx, {
        actorId,
        action: "api_key.created",
        targetType: "api_key",
        targetId: key.id,
        after: {
          name: key.name,
          scopes: key.scopes,
          userId: key.userId,
          expiresAt: key.expiresAt?.toISOString() ?? null,
        },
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

  async revoke(id: string, actorId: string): Promise<ApiKeyMetadata> {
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
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "API key revoked",
        `An administrator revoked the API key ${key.name}.`,
        {
          type: "api-key.revoked",
          targetType: "api-key",
          targetId: id,
          data: { keyName: key.name },
        },
        actorId,
      );
      await recordAudit(tx, {
        actorId,
        action: "api_key.revoked",
        targetType: "api_key",
        targetId: id,
        before: { name: target.name, revokedAt: null },
        after: { name: key.name, revokedAt: key.revokedAt!.toISOString() },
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
    if (
      requiredScopes.some((scope) => scope.startsWith("bookings:")) &&
      !key.userId
    ) {
      throw new AppException(
        403,
        ErrorCode.STUDENT_IDENTITY_REQUIRED,
        "This key has no student identity; create a replacement key linked to an approved student",
      );
    }
    if (key.userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: key.userId },
      });
      if (!user || user.role !== "STUDENT" || user.status !== "APPROVED")
        throw this.invalidKey();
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
    userId: string | null;
    createdAt: Date;
    expiresAt: Date | null;
    revokedAt: Date | null;
    lastUsedAt: Date | null;
  }): ApiKeyMetadata {
    return {
      id: key.id,
      name: key.name,
      scopes: key.scopes,
      userId: key.userId,
      createdAt: key.createdAt.toISOString(),
      expiresAt: key.expiresAt?.toISOString() ?? null,
      revokedAt: key.revokedAt?.toISOString() ?? null,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
    };
  }
}
