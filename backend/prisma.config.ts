import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "migrations",
    seed: "node scripts/seed-rooms.mjs",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
