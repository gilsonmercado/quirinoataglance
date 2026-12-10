import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";

const CATEGORIES = ["economic", "social", "infrastructure", "environmental", "institutional", "other"];
const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;

for (const [name, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-fixture)", "dist-fixture"],
] as const) {
  describe(`data bank, ${name}`, () => {
    it("index has one h1 and six category links with counts", () => {
      const doc = page(root, "data-bank");
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelector("h1")?.textContent).toBe("Data Bank");
      for (const c of CATEGORIES) {
        const a = doc.querySelector(`main a[href="/data-bank/${c}"]`);
        expect(a, c).not.toBeNull();
        expect(a!.closest("li")!.textContent).toMatch(/\d+ indicators?/);
      }
      expect(doc.querySelectorAll("main ul a")).toHaveLength(6);
    });

    it("builds six category pages, each with one h1 and ordered headings", () => {
      for (const c of CATEGORIES) {
        const doc = page(root, `data-bank/${c}`);
        expect(doc.querySelectorAll("h1"), c).toHaveLength(1);
        const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
        levels.forEach((l, i) => {
          if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
        });
        expect(doc.querySelector("title")?.textContent).toContain(site.name);
      }
    });

    it("has no download attribute on any data bank page", () => {
      for (const p of ["data-bank", ...CATEGORIES.map((c) => `data-bank/${c}`)]) {
        expect(page(root, p).querySelectorAll("[download]"), p).toHaveLength(0);
      }
    });
  });
}

describe("data bank, no-data build", () => {
  it("shows exactly one pending notice per category page", () => {
    for (const c of CATEGORIES) {
      const doc = page("dist-pending", `data-bank/${c}`);
      expect(doc.querySelectorAll(".pending"), c).toHaveLength(1);
      expect(doc.querySelectorAll("table"), c).toHaveLength(0);
    }
  });
});

describe("data bank, fixture build", () => {
  it("renders values with source and year, as chart+table or table", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const tables = [...doc.querySelectorAll("table")];
    expect(tables.length).toBeGreaterThanOrEqual(2);
    expect(doc.querySelector("table caption")?.textContent).toBe("Population");
    expect(doc.body.textContent).toContain("300 persons");
    expect(doc.body.textContent).toContain("55 households");
    expect(doc.querySelectorAll(".chart")).toHaveLength(1);
    const notes = [...doc.querySelectorAll(".source-note")];
    expect(notes.some((n) => n.querySelector('a[href="https://example.org/source"]'))).toBe(true);
    // the indicator without values is a pending entry inside a category that has data
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(1);
  });

  it("shows the source of EACH year of a series, with its licence", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const block = [...doc.querySelectorAll(".indicator")].find((b) => b.querySelector("h3")?.textContent === "Population")!;
    const notes = [...block.querySelectorAll(".source-note")].map((n) => n.textContent!);
    expect(notes).toHaveLength(2);
    const test = notes.find((t) => t.includes("Test Source"))!;
    expect(test).toContain("2010");
    expect(test).toContain("2020");
    expect(test).not.toContain("2015");
    expect(test).toContain("Test licence");
    const other = notes.find((t) => t.includes("Other Source"))!;
    expect(other).toContain("2015");
    expect(other).toContain("Other licence");
    expect(block.querySelector('a[href="https://example.org/other"]')).not.toBeNull();
  });

  it("shows the source and licence of a single-year indicator", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const block = [...doc.querySelectorAll(".indicator")].find((b) => b.querySelector("h3")?.textContent === "Households")!;
    const note = block.querySelector(".source-note")!;
    expect(note.textContent).toContain("Test Source");
    expect(note.textContent).toContain("2020");
    expect(note.textContent).toContain("Test licence");
  });

  it("lists every indicator name on an all-pending category page, so the card count is true", () => {
    const doc = page("dist-fixture", "data-bank/infrastructure");
    const names = [...doc.querySelectorAll("main .indicator-names li")].map((li) => li.textContent!.trim());
    expect(names).toEqual(["Schools: Data pending", "Hospitals: Data pending"]);
    expect(doc.querySelectorAll(".pending")).toHaveLength(1);
  });

  it("never renders a source note or number for a text-unit indicator with a stray numeric row", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const h3 = [...doc.querySelectorAll("h3")].find((h) => h.textContent === "Governor")!;
    const block = h3.closest(".indicator")!;
    expect(block.querySelector(".pending")?.textContent).toBe("Data pending");
    expect(block.querySelector(".source-note")).toBeNull();
    expect(block.querySelector("table")).toBeNull();
    expect(block.textContent).not.toMatch(/\d/);
  });

  it("shows one pending notice for an all-empty category, none per indicator", () => {
    const doc = page("dist-fixture", "data-bank/infrastructure");
    expect(doc.querySelectorAll(".pending")).toHaveLength(1);
    expect(doc.querySelectorAll("table")).toHaveLength(0);
  });

  it("treats a category of text-only or empty indicators as one pending notice", () => {
    for (const c of ["economic", "institutional", "other"]) {
      const doc = page("dist-fixture", `data-bank/${c}`);
      expect(doc.querySelectorAll(".pending"), c).toHaveLength(1);
      expect(doc.body.textContent).not.toMatch(/\bNaN\b/);
    }
  });

  it("plots a two-year series", () => {
    const doc = page("dist-fixture", "data-bank/environmental");
    expect(doc.querySelectorAll(".chart")).toHaveLength(1);
    expect(doc.body.textContent).toContain("2,200 mm");
  });

  it("index counts indicators from the data", () => {
    const doc = page("dist-fixture", "data-bank");
    const li = doc.querySelector('main a[href="/data-bank/social"]')!.closest("li")!;
    // the fixture has 4 social indicators; age_under15_pct is on hold (config/shown.ts) and not counted
    expect(li.textContent).toContain("3 indicators");
    const other = doc.querySelector('main a[href="/data-bank/other"]')!.closest("li")!;
    expect(other.textContent).toContain("0 indicators");
  });
});

describe("page CSS", () => {
  it("uses token variables only (no literal minmax widths, px borders or hex colours)", () => {
    for (const f of [
      "src/pages/index.astro",
      "src/pages/data-bank/index.astro",
      "src/pages/data-bank/[category].astro",
      "src/components/SiteHeader.astro",
    ]) {
      const src = readFileSync(f, "utf8");
      const css = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b\d+px\b/);
      expect(css, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});

describe("section headings are unchanged by the page banner", () => {
  it("Data Bank and every category", () => {
    const check = (path: string, sections: string[]) => {
      const doc = page("dist", path);
      expect(doc.querySelector(".page-banner h1"), path).not.toBeNull();
      expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent), path).toEqual(sections);
    };
    check("data-bank", ["Categories"]);
    for (const c of CATEGORIES) check(`data-bank/${c}`, ["Indicators"]);
  });
});
