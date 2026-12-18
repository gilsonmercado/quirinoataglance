import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData, type Dataset } from "../src/lib/data";
import { barangayRanks, townRows } from "../src/lib/places";
import { buildNav } from "../src/lib/nav";
import { site } from "../src/config/site";
import { TABS } from "../src/config/tabs";
import { ON_HOLD_INDICATORS } from "../src/config/shown";
import { steTabSuite } from "./setup/ste";

const docOf = (root: string, path: string) => new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const data = loadData("data");

const HEADINGS = ["The six towns on a map", "The six towns", "Largest and fastest-growing", "Public places", "Sources for this page"];

describe("townRows", () => {
  const rows = townRows(data);
  it("lists the six towns, Diffun first, shares adding up to 100", () => {
    expect(rows).toHaveLength(6);
    expect(rows[0].id).toBe("diffun");
    expect(rows.map((r) => r.people)).toEqual([...rows.map((r) => r.people)].sort((a, b) => b! - a!));
    expect(Math.abs(rows.reduce((s, r) => s + r.share!, 0) - 100)).toBeLessThan(0.1);
    for (const r of rows) {
      expect(Number.isFinite(r.growth!)).toBe(true);
      expect(r.area).not.toBeNull();
      expect(r.density).not.toBeNull();
    }
  });
});

describe("barangayRanks", () => {
  const ds: Dataset = {
    places: [
      { id: "t", name: "T", type: "municipality", psgc: "" },
      { id: "t-a", name: "A", type: "barangay", psgc: "", parent: "t" },
      { id: "t-b", name: "B", type: "barangay", psgc: "", parent: "t" },
      { id: "t-c", name: "C", type: "barangay", psgc: "", parent: "t" },
    ],
    indicators: [],
    sources: [],
    images: [],
    observations: [
      ["t-a", 2020, 100],
      ["t-a", 2024, 120],
      ["t-b", 2024, 5000], // no 2020 count: renamed, split or merged
      ["t-c", 2020, 100],
      ["t-c", 2024, 110],
    ].map(([place, year, value]) => ({ place: place as string, indicator: "population", year: year as number, value: value as number, source: "s", licence: "l" })),
  };
  it("leaves a barangay without a 2020 count out of the growth ranking, never NaN", () => {
    const g = barangayRanks(ds, "growth");
    expect(g.map((r) => r.id)).toEqual(["t-a", "t-c"]);
    expect(g.every((r) => Number.isFinite(r.value))).toBe(true);
  });
  it("still ranks it by people", () => {
    expect(barangayRanks(ds, "people")[0].id).toBe("t-b");
    expect(barangayRanks(ds, "people", 2)).toHaveLength(2);
  });
  it("real data: growth ranking has only barangays with both counts, at most ten", () => {
    const g = barangayRanks(data, "growth");
    expect(g.length).toBeLessThanOrEqual(10);
    for (const r of g) {
      expect(data.observations.some((o) => o.place === r.id && o.indicator === "population" && o.year === 2020 && o.value !== null)).toBe(true);
      expect(Number.isFinite(r.value)).toBe(true);
    }
  });
});

describe("Places tab, real build", () => {
  const doc = docOf("dist", "data-bank/places");
  const html = readFileSync("dist/data-bank/places/index.html", "utf8");
  it("has one h1 and the tab bar with Places current", () => {
    expect([...doc.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["Places"]);
    expect(doc.querySelector('nav.tab-bar [aria-current="page"]')?.textContent?.trim()).toBe("Places");
  });
  it("has the sections in order, ending with the sources", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(HEADINGS);
    for (const s of doc.querySelectorAll("main section")) expect(s.getAttribute("aria-labelledby")).toBeTruthy();
  });
  it("loads no chart, has no download attribute and never says official", () => {
    expect(html).not.toContain("data-chart");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    expect(doc.body.textContent).not.toMatch(/official/i);
    expect(doc.body.textContent).not.toMatch(/\bNaN\b|undefined/);
  });
  it("links to the Atlas and has the map once", () => {
    expect(doc.querySelector('main a[href="/atlas/"]')?.textContent).toBe("See the towns in more detail on the Atlas");
    expect(doc.querySelectorAll(".townmap")).toHaveLength(1);
  });
  it("has the town table, six rows, the town linked", () => {
    const rows = doc.querySelectorAll("main table")[0].querySelectorAll("tbody tr");
    expect(rows).toHaveLength(6);
    expect(rows[0].querySelector("a")?.getAttribute("href")).toBe("/towns/diffun");
  });
  it("every source mark has a target and every source is marked", () => {
    const targets = new Set([...doc.querySelectorAll("ol.refs li")].map((li) => li.id));
    const marked = new Set([...doc.querySelectorAll("a[aria-label^='Source ']")].map((a) => a.getAttribute("href")!.slice(1)));
    expect(marked.size).toBeGreaterThan(0);
    for (const t of marked) expect(targets.has(t), t).toBe(true);
    for (const t of targets) expect(marked.has(t), t).toBe(true);
  });
  it("shows every Public places indicator that is not on hold, with a value or Data pending", () => {
    const text = squash(doc.querySelector('[aria-labelledby="public-heading"]')?.textContent);
    for (const i of data.indicators.filter((x) => x.category === "infrastructure" && !ON_HOLD_INDICATORS.includes(x.id))) {
      expect(text, i.id).toContain(i.label);
    }
    expect(text).toMatch(/Hospitals\s*Data pending/);
  });
  it("shows Data pending for the densest barangays", () => {
    const h = [...doc.querySelectorAll("h3")].find((x) => x.textContent === "Densest barangays")!;
    expect(h.parentElement!.querySelector(".pending")).not.toBeNull();
  });
});

describe("Places tab, fixture build without the new data", () => {
  const doc = docOf("dist-fixture", "data-bank/places");
  it("renders with pending blocks and no NaN or undefined", () => {
    expect(doc.querySelector("h1")?.textContent).toBe("Places");
    const text = doc.body.textContent!;
    expect(text).not.toMatch(/\bNaN\b|undefined/);
    const rank = doc.querySelector('[aria-labelledby="rank-heading"]')!;
    expect(rank.querySelectorAll(".pending").length).toBeGreaterThan(0);
    expect(doc.querySelector('[aria-labelledby="public-heading"]')!.querySelectorAll(".pending").length).toBeGreaterThan(0);
    expect(doc.querySelectorAll("[data-chart]")).toHaveLength(0);
  });
  it("shows pending where the real build has rows, so the block depends on the data", () => {
    const h3 = (d: Document) => [...d.querySelectorAll("h3")].find((x) => x.textContent === "Barangays with the most people, 2024")!;
    const real = docOf("dist", "data-bank/places");
    expect(h3(doc).parentElement!.querySelector(".pending")).not.toBeNull();
    expect(h3(doc).parentElement!.querySelectorAll("li")).toHaveLength(0);
    expect(h3(real).parentElement!.querySelector(".pending")).toBeNull();
    expect(h3(real).parentElement!.querySelectorAll("li").length).toBeGreaterThan(0);
    const towns = (d: Document) => d.querySelector('[aria-labelledby="towns-heading"]')!;
    expect(towns(doc).querySelector(".pending")).not.toBeNull();
    expect(towns(doc).querySelector("table")).toBeNull();
    expect(towns(real).querySelector("table")).not.toBeNull();
  });
});

describe("OpenStreetMap counts note, real build", () => {
  it("does not list tags for the scene.ph fallback counts, and says they are unchecked", () => {
    const text = squash(docOf("dist", "data-bank/places").querySelector('[aria-labelledby="public-heading"]')!.textContent);
    expect(text).not.toMatch(/Tags counted|amenity=|office=|leisure=/);
    expect(text).toContain("does not check them");
    expect(text).toContain("30 September 2026");
  });
});

describe("old Public places address", () => {
  it("is a stub forwarding to /data-bank/places/", () => {
    expect(existsSync("dist/data-bank/infrastructure/index.html")).toBe(true);
    const d = docOf("dist", "data-bank/infrastructure");
    expect(d.querySelector('meta[http-equiv="refresh"]')?.getAttribute("content")).toMatch(/url=\/data-bank\/places\/$/);
  });
});

describe("links to the Places tab", () => {
  it("the tab bar, the Data menu and the Data Bank card point to /data-bank/places/", () => {
    expect(TABS.find((t) => t.id === "places")?.href).toBe("/data-bank/places/");
    const nav = buildNav(site.nav, data);
    const group = nav.find((n) => n.label === "Data" && "items" in n) as { items: { label: string; href: string }[] };
    expect(group.items.find((i) => i.label === "Public places")?.href).toBe("/data-bank/places/");
    const a = docOf("dist", "data-bank").querySelector('main ul.entries a[href="/data-bank/places/"]');
    expect(a?.textContent).toBe("Public places");
  });
});

steTabSuite("data-bank/places");
