import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import TownMap from "../src/components/charts/TownMap.astro";
import { breaks, loadTownShapes, viewHeight } from "../src/lib/townmap";

const GEO = "public/geo/quirino-municipalities.geojson";
const towns = loadTownShapes(GEO).map((s, i) => ({ id: s.id, name: s.name, people: 1000 * (i + 1), density: 20 * (i + 1), growth: i === 0 ? null : i / 2 }));

async function render(props: Record<string, unknown>) {
  const c = await AstroContainer.create();
  const html = await c.renderToString(TownMap, { props });
  return { html, doc: new JSDOM(html).window.document };
}

describe("townmap lib", () => {
  it("projects six towns into the viewBox", () => {
    const shapes = loadTownShapes(GEO);
    expect(shapes).toHaveLength(6);
    const h = viewHeight(shapes);
    for (const s of shapes) {
      expect(s.d.length).toBeGreaterThan(10);
      for (const m of s.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
        expect(Number(m[1])).toBeGreaterThanOrEqual(0);
        expect(Number(m[1])).toBeLessThanOrEqual(100);
        expect(Number(m[2])).toBeGreaterThanOrEqual(0);
        expect(Number(m[2])).toBeLessThanOrEqual(h);
      }
      expect(s.labelX).toBeGreaterThan(0);
      expect(s.labelY).toBeGreaterThan(0);
    }
  });
  it("returns [] for a missing file", () => expect(loadTownShapes("nope.geojson")).toEqual([]));
  it("breaks gives 3 ascending boundaries", () => {
    const b = breaks([1, 2, 3, 4, 5, 6, 7, 8], 4);
    expect(b).toHaveLength(3);
    expect(b[0]).toBeLessThan(b[1]);
    expect(b[1]).toBeLessThan(b[2]);
  });
});

describe("breaks with ties", () => {
  const strictlyUp = (b: number[]) => b.every((x, i) => i === 0 || x > b[i - 1]);
  it("tied values give no duplicate boundaries", () => {
    const b = breaks([5, 5, 5, 5, 9, 9, 9, 12], 4);
    expect(strictlyUp(b)).toBe(true);
    expect(b.length).toBeLessThanOrEqual(3);
  });
  it("all-equal values give no boundaries", () => expect(breaks([7, 7, 7, 7], 4)).toEqual([]));
  it("a single value gives no boundaries", () => expect(breaks([7], 4)).toEqual([]));
  it("no values gives none", () => expect(breaks([], 4)).toEqual([]));
});

describe("TownMap with missing figures", () => {
  it("renders with every value null, legends say No figure, no NaN/undefined", async () => {
    const all = towns.map((t) => ({ ...t, people: null, density: null, growth: null }));
    const { html, doc } = await render({ towns: all });
    expect(html).not.toMatch(/NaN|undefined/);
    for (const k of ["people", "density", "growth"]) {
      expect(doc.querySelector(`.leg-${k}`)!.textContent).toContain("No figure");
      expect(doc.querySelectorAll(`path.${k[0]}-none`)).toHaveLength(6);
    }
  });
  it("renders with some values null and with tied values", async () => {
    const some = towns.map((t, i) => ({ ...t, people: i % 2 ? null : 500, density: i < 2 ? null : 10, growth: i === 5 ? 1.5 : null }));
    const { html, doc } = await render({ towns: some });
    expect(html).not.toMatch(/NaN|undefined/);
    expect(doc.querySelector(".leg-people")!.textContent).toContain("No figure");
    const items = [...doc.querySelectorAll(".leg-people li")].map((l) => l.textContent);
    expect(new Set(items).size).toBe(items.length);
  });
});

describe("TownMap", () => {
  it("has a fieldset with three labelled radios, People checked", async () => {
    const { doc } = await render({ towns });
    const fs = doc.querySelector("fieldset")!;
    expect(fs.querySelector("legend")?.textContent).toBe("Shade the towns by");
    const radios = [...fs.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(radios).toHaveLength(3);
    expect(radios.map((r) => doc.querySelector(`label[for="${r.id}"]`)?.textContent)).toEqual(["People", "People per km²", "Growth each year"]);
    expect(radios.map((r) => r.hasAttribute("checked"))).toEqual([true, false, false]);
    expect(new Set(radios.map((r) => r.name)).size).toBe(1);
    expect(doc.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(doc.querySelectorAll("script")).toHaveLength(0);
  });
  it("hatches a town with no figure and says so in the legend", async () => {
    const { doc } = await render({ towns });
    expect(doc.querySelector("pattern#tm-hatch")).not.toBeNull();
    expect(doc.querySelectorAll("path.g-none")).toHaveLength(1);
    expect(doc.querySelectorAll("path.p-none")).toHaveLength(0);
    expect(doc.querySelectorAll("svg path")).toHaveLength(6);
    expect(doc.querySelector("svg path")!.getAttribute("class")).toMatch(/^town p-\d d-\d g-(\d|none)/);
    expect(doc.querySelector(".leg-growth")!.textContent).toContain("No figure");
    expect(doc.querySelector(".leg-people")!.textContent).not.toContain("No figure");
  });
  it("writes each town name as text, with no data-chart", async () => {
    const { html, doc } = await render({ towns });
    const names = [...doc.querySelectorAll("svg text")].map((t) => t.textContent);
    for (const t of towns) expect(names).toContain(t.name);
    expect(html).not.toContain("data-chart");
  });
  it("renders nothing without the GeoJSON", async () => {
    const { html } = await render({ towns, shapesFile: "nope.geojson" });
    expect(html.trim()).toBe("");
  });
});
