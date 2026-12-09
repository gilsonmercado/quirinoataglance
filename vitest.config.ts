/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";
import { sameVitestAlias } from "./tests/setup/same-vitest";

export default getViteConfig({
  resolve: { alias: sameVitestAlias() },
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/launch/**", "node_modules/**"],
    globalSetup: ["tests/setup/build.ts"],
  },
});
