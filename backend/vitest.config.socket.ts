import { defineConfig } from "vitest/config";
import integrationConfig from "./vitest.config.e2e.js";

// Exercise the real Nest gateway without loading database setup or M3/M4.
export default defineConfig({
  ...integrationConfig,
  test: {
    ...integrationConfig.test,
    include: ["test/realtime.e2e-spec.ts"],
    setupFiles: [],
  },
});
