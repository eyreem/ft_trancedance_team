import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { PrismaService } from "../src/prisma.service.js";

export async function sessionFixture(
  prisma: PrismaService,
  role: "STUDENT" | "ADMIN" = "STUDENT",
  status: "APPROVED" | "PENDING" | "SUSPENDED" = "APPROVED",
) {
  const token = randomBytes(32).toString("base64url");
  const user = await prisma.user.create({
    data: {
      email: `${randomUUID()}@example.test`,
      passwordHash: "unused-test-fixture",
      role,
      status,
      sessions: {
        create: {
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 300_000),
        },
      },
    },
  });
  return { ...user, cookie: `sid=${token}` };
}
