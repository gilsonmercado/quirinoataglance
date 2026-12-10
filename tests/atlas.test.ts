// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { JSDOM } from "jsdom";
import { buildLegendSteps, initAtlasMap, stepIndex } from "../src/scripts/atlas-map";
import { site } from "../src/config/site";

const page = (root: string) => new JSDOM(readFileSync(`${root}/atlas/index.html`, "utf8")).window.document;
const SLUGS = ["aglipay", "cabarroguis", "diffun", "maddela", "nagtipunan", "saguday"];

describe("buildLegendSteps", () => {
  it("returns contiguous steps covering min to max", () => {
    const steps = buildLegendSteps([1, 2, 3, 4, 5, 6], 3);
    expect(steps).toHaveLength(3);
    expect(steps[0].min).toBe(1);
    expect(steps[2].max).toBe(6);
    expect(steps[1].min).toBe(steps[0].max);
    expect(steps[2].min).toBe(steps[1].max);
  });
  it("excludes empty values and returns no steps when nothing has a value", () => {
    const withGaps = [1, null, 6, Number.NaN, undefined] as unknown as number[];
    const steps = buildLegendSteps(withGaps, 2);
    expect(steps[0].min).toBe(1);
    expect(steps[steps.length - 1].max).toBe(6);
    expect(buildLegendSteps([], 3)).toEqual([]);
    expect(buildLegendSteps([null as unknown as number], 3)).toEqual([]);
  });
  it("gives a single step when all values are equal", () => {
    expect(buildLegendSteps([5, 5], 4)).toEqual([{ min: 5, max: 5 }]);
  });
  it("stepIndex places values in steps and leaves missing values out", () => {
    const steps = buildLegendSteps([1, 2, 3, 4, 5, 6], 3);
    expect(stepIndex(1, steps)).toBe(0);
    expect(stepIndex(3.5, steps)).toBe(1);
    expect(stepIndex(6, steps)).toBe(2);
    expect(stepIndex(null, steps)).toBe(-1);
  });
});

describe("initAtlasMap without a boundary file", () => {
  it("shows the could-not-be-loaded note and leaves the map hidden", async () => {
    document.body.innerHTML = `
      <section id="atlas" data-atlas='{"geoUrl":"/geo/missing.geojson","measures":[],"towns":[]}'>
        <p id="atlas-error" hidden>The map could not be loaded. The table below has the same figures.</p>
        <div id="atlas-controls" hidden></div><div id="atlas-map" hidden></div>
      </section>`;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await initAtlasMap();
    expect(document.getElementById("atlas-error")!.hidden).toBe(false);
    expect(document.getElementById("atlas-map")!.hidden).toBe(true);
    expect(document.getElementById("atlas-controls")!.hidden).toBe(true);
    vi.unstubAllGlobals();
  });
  it("treats a non-OK response the same way", async () => {
    document.getElementById("atlas-error")!.hidden = true;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await initAtlasMap();
    expect(document.getElementById("atlas-error")!.hidden).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("boundary file", () => {
  it("is small and has the six municipalities matched to place ids", () => {
    const f = "public/geo/quirino-municipalities.geojson";
    expect(existsSync(f)).toBe(true);
    expect(statSync(f).size).toBeLessThan(100 * 1024);
    const g = JSON.parse(readFileSync(f, "utf8"));
    expect(g.features.map((x: { properties: { id: string } }) => x.properties.id).sort()).toEqual(SLUGS);
  });
  it("is recorded in sources.csv with a licence", () => {
    const csv = readFileSync("data/sources.csv", "utf8");
    expect(csv).toContain("geoBoundaries");
    expect(csv).toContain("CC BY 3.0 IGO");
    expect(csv).toMatch(/geoBoundaries[^\n]*\(2020\)/);
  });
});

for (const [label, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-towns)", "dist-towns"],
] as const) {
  describe(`atlas page, ${label}`, () => {
    const doc = page(root);
    it("has one h1, ordered headings, labelled sections and the site title", () => {
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelector("title")?.textContent).toContain(site.name);
      const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
      levels.forEach((l, i) => {
        if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
      });
      for (const s of doc.querySelectorAll("main section[aria-labelledby]")) {
        expect(doc.getElementById(s.getAttribute("aria-labelledby")!)).not.toBeNull();
      }
      expect(doc.querySelectorAll("main section[aria-labelledby]").length).toBeGreaterThanOrEqual(3);
    });
    it("has a labelled colour-by select with population, density and growth", () => {
      const select = doc.querySelector("select")!;
      expect(select).not.toBeNull();
      expect(doc.querySelector(`label[for="${select.id}"]`)?.textContent).toMatch(/colour by/i);
      expect([...select.querySelectorAll("option")].map((o) => o.value)).toEqual(["population", "density", "growth"]);
    });
    it("lists every municipality in a table with links to its page", () => {
      const rows = [...doc.querySelectorAll("table tbody tr")];
      expect(rows).toHaveLength(6);
      expect(rows.map((r) => r.querySelector("th a")?.getAttribute("href"))).toEqual(SLUGS.map((s) => `/towns/${s}`));
    });
    it("shows the boundary note and the boundary credit", () => {
      const text = doc.body.textContent!;
      expect(text).toContain("a guide, not legal boundaries");
      expect(text).toContain("geoBoundaries");
      expect(text).toContain("CC BY 3.0 IGO");
      const link = doc.querySelector('main a[href*="geoboundaries.org"]')!;
      expect(link).not.toBeNull();
      expect(link.getAttribute("href")).not.toMatch(/\/api\/|\.json/);
      expect(doc.querySelector(".credit")!.textContent).toContain("2020");
      expect(doc.querySelector(".credit")!.textContent).toContain("19 January 2023");
    });
    it("has a map-error note hidden by default, hidden controls, and no download", () => {
      expect(doc.getElementById("atlas-error")!.hasAttribute("hidden")).toBe(true);
      expect(doc.getElementById("atlas-controls")!.hasAttribute("hidden")).toBe(true);
      expect(doc.getElementById("atlas-legend")!.hasAttribute("hidden")).toBe(true);
      expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    });
    it("loads the map script and no tile layer or external tiles", () => {
      const html = readFileSync(`${root}/atlas/index.html`, "utf8");
      expect(html).not.toMatch(/tile\.openstreetmap|tileLayer/);
    });
  });
}

describe("atlas page values", () => {
  it("no-data build: every value cell is Data pending", () => {
    const cells = page("dist-pending").querySelectorAll("tbody td");
    expect(cells.length).toBeGreaterThan(0);
    for (const td of cells) {
      expect(td.textContent!.trim()).toBe("Data pending");
    }
  });
  it("fixture build: values show with year and a source note", () => {
    const doc = page("dist-towns");
    const row = doc.querySelector("tbody tr")!;
    expect(row.textContent).toContain("(2020)");
    expect(doc.querySelector(".source-note")?.textContent).toContain("Test Source");
    expect(JSON.parse(doc.querySelector("[data-atlas]")!.getAttribute("data-atlas")!).towns).toHaveLength(6);
  });
  it("page copy has no digits", () => {
    const doc = page("dist");
    for (const p of doc.querySelectorAll("main p:not(.source-note)")) {
      // Only the licence name and the boundary dates in the credit may contain digits.
      const text = p.classList.contains("credit")
        ? p.textContent!.replace("CC BY 3.0 IGO", "").replace("boundary year 2020", "").replace("19 January 2023", "")
        : p.textContent!;
      expect(text).not.toMatch(/\d/);
    }
  });
});

describe("page CSS and script", () => {
  it("adds no page-level focus rule or section margin override, and hidden elements stay hidden", () => {
    const src = readFileSync("src/pages/atlas.astro", "utf8");
    const css = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)![1];
    expect(css).not.toMatch(/:focus/);
    expect(css).not.toMatch(/(^|\n)\s*section\s*\{/);
    expect(css).toMatch(/\.legend\[hidden\]/);
    expect(css).toMatch(/\.controls\[hidden\]/);
  });
  it("reuses the shared PENDING constant", () => {
    expect(readFileSync("src/scripts/atlas-map.ts", "utf8")).not.toMatch(/const PENDING/);
  });
  it("uses token variables only", () => {
    for (const f of ["src/pages/atlas.astro", "src/scripts/atlas-map.ts"]) {
      const src = readFileSync(f, "utf8");
      const css = f.endsWith(".astro") ? (src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "") : src;
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b\d+px\b/);
      expect(css, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, f).not.toMatch(/\brgba?\(/);
    }
  });
});

describe("section headings are unchanged by the page banner", () => {
  it("Atlas", () => {
    const doc = page("dist");
    expect(doc.querySelector(".page-banner h1")?.textContent).toBe("Atlas");
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual([
      "Map",
      "Figures by municipality",
      "About the boundaries",
    ]);
  });
});
