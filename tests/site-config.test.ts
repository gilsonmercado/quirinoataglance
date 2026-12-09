import { describe, expect, it } from "vitest";
import { site } from "../src/config/site";

describe("site config", () => {
  it("has the site name", () => {
    expect(site.name).toBe("Quirino at a Glance");
  });

  it("disclaimer says independent and never official", () => {
    expect(site.disclaimer).toContain("independent");
    expect(site.disclaimer.toLowerCase()).not.toContain("official");
  });

  it("nav has no duplicate hrefs", () => {
    const hrefs = site.nav.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
