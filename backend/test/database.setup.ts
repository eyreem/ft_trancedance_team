import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, beforeEach } from "vitest";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.endsWith("_test")) {
  throw new Error(
    "Set TEST_DATABASE_URL to a disposable database ending in _test.",
  );
}

// The application and the cleanup client must use the same test database.
process.env.DATABASE_URL = databaseUrl;
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: databaseUrl,
    options: "-c timezone=UTC",
  }),
});

async function clearTestData() {
  // User deletion also removes sessions and notifications through foreign keys.
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.rateLimitBucket.deleteMany(),
    prisma.booking.deleteMany(),
    prisma.apiKey.deleteMany(),
    prisma.user.deleteMany(),
    prisma.room.deleteMany(),
  ]);
}

beforeAll(() => prisma.$connect());
beforeEach(clearTestData);
afterAll(async () => {
  try {
    await clearTestData();
  } finally {
    await prisma.$disconnect();
  }
});
