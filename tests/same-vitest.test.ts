import { describe, expect, it } from "vitest";
import { sameVitestAlias } from "./setup/same-vitest";

describe("sameVitestAlias", () => {
  it("keeps the drive letter exactly as the CLI path has it", () => {
    for (const drive of ["d", "D"]) {
      const [alias] = sameVitestAlias(`${drive}:\\Quirino_Glance\\node_modules\\vitest\\vitest.mjs`);
      expect(alias.replacement).toBe(`${drive}:/Quirino_Glance/node_modules/vitest/dist/index.js`);
      expect(alias.find.test("vitest")).toBe(true);
      expect(alias.find.test("vitest/config")).toBe(false);
    }
  });

  it("works with forward slashes", () => {
    const [alias] = sameVitestAlias("/home/me/site/node_modules/vitest/vitest.mjs");
    expect(alias.replacement).toBe("/home/me/site/node_modules/vitest/dist/index.js");
  });

  it("adds no alias when vitest was not started from its own CLI", () => {
    expect(sameVitestAlias(undefined)).toEqual([]);
    expect(sameVitestAlias("/home/me/site/node_modules/.bin/vitest")).toEqual([]);
    expect(sameVitestAlias("C:\\tools\\other-runner.js")).toEqual([]);
  });
});
