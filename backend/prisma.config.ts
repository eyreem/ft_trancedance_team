import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "migrations",
    seed: "node scripts/seed-rooms.mjs",
  },
  datasource: {
    // Client generation needs only the schema. Database commands still require a URL.
    url: process.env.DATABASE_URL,
  },
});
