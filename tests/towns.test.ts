import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { site } from "../src/config/site";

const SLUGS = ["aglipay", "cabarroguis", "diffun", "maddela", "nagtipunan", "saguday"];
const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const names = Object.fromEntries(
  loadData()
    .places.filter((p) => p.type === "municipality")
    .map((p) => [p.id, p.name]),
);

for (const [label, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-towns)", "dist-towns"],
] as const) {
  describe(`town pages, ${label}`, () => {
    it("builds exactly six town pages", () => {
      const built = readdirSync(`${root}/towns`, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(`${root}/towns/${d.name}/index.html`))
        .map((d) => d.name)
        .sort();
      expect(built).toEqual(SLUGS);
    });

    it("each page has one h1 equal to the town name, ordered headings, site title", () => {
      for (const s of SLUGS) {
        const doc = page(root, `towns/${s}`);
        expect(doc.querySelectorAll("h1"), s).toHaveLength(1);
        expect(doc.querySelector("h1")?.textContent).toBe(names[s]);
        expect(doc.querySelector("title")?.textContent).toContain(site.name);
        const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
        levels.forEach((l, i) => {
          if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
        });
        expect(doc.querySelectorAll("main section[aria-labelledby]").length).toBeGreaterThanOrEqual(4);
      }
    });

    it("index has one h1, six town links and a sortable table of six linked rows", () => {
      const doc = page(root, "towns");
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      const table = doc.querySelector("table[data-sortable]")!;
      expect(table).not.toBeNull();
      expect(table.querySelectorAll("tbody tr")).toHaveLength(6);
      const links = [...table.querySelectorAll("tbody th a")].map((a) => a.getAttribute("href"));
      expect(links).toEqual(SLUGS.map((s) => `/towns/${s}`));
      expect(doc.querySelectorAll('main ul a[href^="/towns/"]')).toHaveLength(6);
      expect([...table.querySelectorAll("thead th")].map((t) => t.textContent!.trim())).toHaveLength(5);
    });

    it("has no download attribute", () => {
      for (const p of ["towns", ...SLUGS.map((s) => `towns/${s}`)]) {
        expect(page(root, p).querySelectorAll("[download]"), p).toHaveLength(0);
      }
    });
  });
}

describe("town pages, real build with empty observations", () => {
  it("shows pending states and no table on a town page", () => {
    const doc = page("dist", "towns/aglipay");
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(4);
    expect(doc.querySelectorAll("main table")).toHaveLength(0);
    expect(doc.querySelectorAll(".source-note")).toHaveLength(0);
  });
});

describe("town pages, fixture build", () => {
  it("renders values with source and year", () => {
    const doc = page("dist-towns", "towns/aglipay");
    const text = doc.body.textContent!;
    expect(text).toContain("1,200 persons");
    expect(text).toContain("250.50 km²");
    expect(text).toContain("12.50%");
    expect(text).toContain("1.80%");
    expect(doc.querySelector("table caption")?.textContent).toBe("Population");
    expect(doc.querySelectorAll(".chart").length).toBeGreaterThanOrEqual(1);
    const note = doc.querySelector(".source-note")!;
    expect(note.textContent).toContain("Test Source");
    expect(note.textContent).toContain("2020");
    expect(note.querySelector('a[href="https://example.org/source"]')).not.toBeNull();
  });

  it("a town with no rows still builds and shows pending", () => {
    const doc = page("dist-towns", "towns/saguday");
    expect(doc.querySelector("h1")?.textContent).toBe("Saguday");
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(4);
    expect(doc.querySelectorAll("main table")).toHaveLength(0);
    expect(doc.body.textContent).not.toMatch(/\bNaN\b/);
  });

  it("index table shows values, pending cells and sources", () => {
    const doc = page("dist-towns", "towns");
    const rows = [...doc.querySelectorAll("table tbody tr")];
    const aglipay = rows[0].textContent!;
    expect(aglipay).toContain("1,200 persons");
    expect(aglipay).toContain("250.50 km²");
    expect(rows[5].textContent).toContain("Data pending");
    expect(doc.querySelector(".source-note")?.textContent).toContain("Test Source");
  });
});

describe("town page copy", () => {
  it("has no digits in the sentences written in the page source", () => {
    for (const f of ["src/pages/towns/index.astro", "src/pages/towns/[town].astro"]) {
      const src = readFileSync(f, "utf8");
      const markup = src.replace(/^---[\s\S]*?---/, "").replace(/<style[\s\S]*?<\/style>/g, "");
      const frontmatter = src.match(/^---([\s\S]*?)---/)?.[1] ?? "";
      const strings = [...frontmatter.matchAll(/"([^"]*)"|`([^`]*)`/g)]
        .map((m) => m[1] ?? m[2])
        .filter((s) => !s.startsWith(".") && !s.startsWith("/") && !/^[a-z0-9_]+$/.test(s));
      const text = markup.replace(/<[^>]+>/g, " ").replace(/\{[^}]*\}/g, " ");
      for (const chunk of [text, ...strings]) {
        // heading tags such as h1 are markup, not copy; strip tag names before checking
        expect(chunk, f).not.toMatch(/\d/);
      }
    }
  });
});

describe("town pages CSS", () => {
  it("uses token variables only", () => {
    for (const f of ["src/pages/towns/index.astro", "src/pages/towns/[town].astro"]) {
      const css = readFileSync(f, "utf8").match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b\d+px\b/);
      expect(css, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});
