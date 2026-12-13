import { describe, expect, it } from "vitest";
import { site } from "../src/config/site";
import { buildNav, flatLinks } from "../src/lib/nav";
import { loadData } from "../src/lib/data";
import { categoryHref, categoryInfo, LISTED_CATEGORIES } from "../src/config/categories";

describe("site config", () => {
  it("has the site name", () => {
    expect(site.name).toBe("Quirino at a Glance");
  });

  it("disclaimer says independent and never official", () => {
    expect(site.disclaimer).toContain("independent");
    expect(site.disclaimer.toLowerCase()).not.toContain("official");
  });

  it("declares cta and search", () => {
    expect(site.cta).toEqual({ label: "Data Bank", href: "/data-bank" });
    expect(site.searchHref).toBe("/search");
  });

  describe("nav", () => {
    const nav = buildNav(site.nav, loadData());
    const group = (label: string) =>
      nav.find((n) => n.label === label) as { label: string; items: { label: string; href: string }[] };

    it("has the agreed top-level order", () => {
      expect(nav.map((n) => n.label)).toEqual(["Home", "About", "Data", "Atlas", "Towns", "Plans & Reports", "Contact"]);
    });
    it("About group", () => {
      expect(group("About").items).toEqual([
        { label: "About the project", href: "/about" },
        { label: "History and culture", href: "/history" },
        { label: "Featured places", href: "/places" },
        { label: "Sources", href: "/sources" },
        { label: "Glossary", href: "/glossary" },
      ]);
    });
    it("Data group is the overview plus one link per listed category, from categories.ts; People goes to its tab", () => {
      const items = group("Data").items;
      expect(items[0]).toEqual({ label: "Data Bank overview", href: "/data-bank" });
      expect(LISTED_CATEGORIES).toEqual(["economic", "social", "infrastructure", "environmental", "institutional"]);
      expect(items.slice(1).map((i) => i.label)).toEqual(LISTED_CATEGORIES.map((k) => categoryInfo[k].title));
      expect(items.slice(1).map((i) => i.href)).toEqual(LISTED_CATEGORIES.map(categoryHref));
      expect(items.find((i) => i.label === "People")?.href).toBe("/data-bank/people/");
      expect(items.map((i) => i.label)).not.toContain("Other figures");
    });
    it("Towns group is the overview, the six municipalities from places.csv, then the elected leaders page", () => {
      const items = group("Towns").items;
      expect(items[0]).toEqual({ label: "Towns overview", href: "/towns" });
      const towns = loadData().places.filter((p) => p.type === "municipality");
      expect(towns).toHaveLength(6);
      expect(items.slice(1, -1)).toEqual(towns.map((t) => ({ label: t.name, href: `/towns/${t.id}` })));
      expect(items[items.length - 1]).toEqual({ label: "Elected leaders", href: "/government" });
    });
    it("Atlas group is the town map and the barangay map", () => {
      expect(group("Atlas").items).toEqual([
        { label: "Town map", href: "/atlas" },
        { label: "Barangay map", href: "/atlas/barangays" },
      ]);
    });
    it("Home, Plans and Contact are plain links; no group has fewer than 2 items", () => {
      for (const l of ["Home", "Plans & Reports", "Contact"]) {
        expect(nav.find((n) => n.label === l)).toHaveProperty("href");
      }
      for (const n of nav) if ("items" in n) expect(n.items.length).toBeGreaterThanOrEqual(2);
    });
    it("has no duplicate hrefs", () => {
      const hrefs = flatLinks(nav).map((i) => i.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    });
  });
});
