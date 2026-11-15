import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  // Preserve the legacy decorators/metadata expected by NestJS.
  oxc: {
    decorator: {
      legacy: true,
      emitDecoratorMetadata: true,
    },
    assumptions: {
      setPublicClassFields: true,
    },
    typescript: {
      removeClassFieldsWithoutInitializer: true,
    },
  },
  test: {
    globals: true,
    root: "./",
    include: ["**/*.e2e-spec.ts"],
    setupFiles: ["./test/database.setup.ts"],
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,

    server: {
      // Load NestJS packages in the same Vite module runner to avoid
      // mismatched ESM named exports from @nestjs/common/internal.
      deps: {
        inline: [/@nestjs\//],
      },
    },
  },
});
