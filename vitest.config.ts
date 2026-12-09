/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

export default getViteConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/launch/**", "node_modules/**"],
    globalSetup: ["tests/setup/build.ts"],
  },
});
