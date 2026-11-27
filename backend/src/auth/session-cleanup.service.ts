import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../prisma.service.js";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const BATCH_SIZE = 1000;
const MAX_BATCHES_PER_RUN = 10;

@Injectable()
export class SessionCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.cleanup(), CLEANUP_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async cleanup(): Promise<void> {
    try {
      for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch += 1) {
        const deleted = await this.prisma.$executeRaw`
          DELETE FROM "Session"
          WHERE ctid IN (
            SELECT ctid FROM "Session"
            WHERE "expiresAt" <= NOW()
            ORDER BY "expiresAt"
            LIMIT ${BATCH_SIZE}
          )
        `;
        if (deleted < BATCH_SIZE) break;
      }
      for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch += 1) {
        const deleted = await this.prisma.$executeRaw`
          DELETE FROM "RateLimitBucket"
          WHERE ctid IN (
            SELECT ctid FROM "RateLimitBucket"
            WHERE "updatedAt" <= NOW() - INTERVAL '24 hours'
            ORDER BY "updatedAt"
            LIMIT ${BATCH_SIZE}
          )
        `;
        if (deleted < BATCH_SIZE) break;
      }
    } catch (error) {
      this.logger.error("Expired session cleanup failed", error instanceof Error ? error.stack : String(error));
    }
  }
}
