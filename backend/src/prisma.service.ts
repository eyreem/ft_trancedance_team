import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required. See backend/.env.example.");
    }
    const adapter = new PrismaPg({
      connectionString,
      // Prisma serializes date parameters in UTC; match that on every connection.
      options: "-c timezone=UTC",
    });
    // Internal marker: never returned to clients unless a query selects it.
    super({ adapter, omit: { room: { deletedAt: true } } });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
