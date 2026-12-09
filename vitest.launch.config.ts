/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import { sameVitestAlias } from "./tests/setup/same-vitest";

// Launch checks run against an existing build of dist/ (npm run test:launch builds first).
export default defineConfig({
  resolve: { alias: sameVitestAlias() },
  test: {
    include: ["tests/launch/**/*.{test,spec}.ts"],
    testTimeout: 120000,
    hookTimeout: 120000,
  },
});
