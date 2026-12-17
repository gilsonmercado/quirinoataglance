import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { centrePoint, townHeights } from "../src/lib/land";
import { buildNav } from "../src/lib/nav";
import { site } from "../src/config/site";
import { TABS } from "../src/config/tabs";
import { RAIN_MONTHS, TEMP_MONTHS } from "../src/config/shown";

const docOf = (root: string, path: string) => new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const data = loadData("data");

const HEADINGS = [
  "Key figures",
  "Heights by town",
  "Rivers",
  "Mountains",
  "Protected areas and river basin",
  "Weather through the year",
  "Climate type",
  "Know your hazards",
  "Sources for this page",
];
const section = (d: Document, id: string) => squash(d.querySelector(`[aria-labelledby="${id}"]`)?.textContent);

describe("townHeights", () => {
  it("lists the six towns in file order with their stored heights", () => {
    const rows = townHeights(data);
    expect(rows.map((r) => r.id)).toEqual(data.places.filter((p) => p.type === "municipality").map((p) => p.id));
    expect(rows).toHaveLength(6);
    for (const r of rows) {
      expect(r.lowest).not.toBeNull();
      expect(r.average).not.toBeNull();
      expect(r.highest).not.toBeNull();
    }
  });
  it("gives null, not NaN, for a town without a figure", () => {
    const ds = { ...data, observations: [] };
    for (const r of townHeights(ds)) expect([r.lowest, r.average, r.highest]).toEqual([null, null, null]);
  });
});

describe("centrePoint", () => {
  it("is near scene's figure (a sanity bound only) and rounded to 5 decimals", () => {
    const c = centrePoint()!;
    expect(Math.abs(c.lat - 16.27661)).toBeLessThan(0.1);
    expect(Math.abs(c.lon - 121.65459)).toBeLessThan(0.1);
    expect(c.lat).toBe(Math.round(c.lat * 1e5) / 1e5);
    expect(c.lon).toBe(Math.round(c.lon * 1e5) / 1e5);
  });
  it("is null when the outline is missing", () => expect(centrePoint("no-such-file.geojson")).toBeNull());
});

describe("Land tab, real build", () => {
  const doc = docOf("dist", "data-bank/land");
  const html = readFileSync("dist/data-bank/land/index.html", "utf8");
  const text = squash(doc.body.textContent);
  it("has one h1 and the tab bar with Land current", () => {
    expect([...doc.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["Land"]);
    expect(doc.querySelector('nav.tab-bar [aria-current="page"]')?.textContent?.trim()).toBe("Land");
  });
  it("has the sections in order, each labelled", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(HEADINGS);
    for (const s of doc.querySelectorAll("main section")) expect(s.getAttribute("aria-labelledby")).toBeTruthy();
  });
  it("shows the key numbers", () => {
    expect(text).toContain("3,139.48");
    expect(text).toContain("1,767");
    expect(text).toContain("Type III");
    expect(section(doc, "weather-heading")).toContain("estimate");
    expect(section(doc, "figures-heading")).toContain("No coastline");
  });
  it("marks scene.ph blocks as not checked by this site, and credits OpenStreetMap on rivers and peaks", () => {
    for (const id of ["rivers-heading", "mountains-heading", "protected-heading", "climate-heading"]) {
      expect(section(doc, id), id).toContain("not checked by this site");
    }
    for (const id of ["rivers-heading", "mountains-heading"]) expect(section(doc, id), id).toContain("© OpenStreetMap contributors, ODbL");
  });
  it("loads no chart library, canvas or script chart; no NaN, undefined or official", () => {
    expect(html).not.toContain("data-chart");
    expect(html).not.toContain("<canvas");
    expect(html.toLowerCase()).not.toContain("chart.js");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    expect(text).not.toMatch(/\bNaN\b|undefined|\[object/);
    expect(text).not.toMatch(/official/i);
  });
  it("lists rivers from the data: the count line, whole length only where known", () => {
    const s = section(doc, "rivers-heading");
    expect(s).toContain("Of the 15 rivers scene.ph counts, these 8 are listed.");
    expect(s).toContain("Cagayan River: 102.3 km inside Quirino, 521.5 km in all.");
    expect(s).toContain("Dumatata River: 47.6 km inside Quirino.");
    expect(s).not.toContain("Dumatata River: 47.6 km inside Quirino, ");
  });
  it("lists peaks, those without a height as height not mapped", () => {
    const s = section(doc, "mountains-heading");
    expect(s).toContain("1,808 m");
    expect(s).toContain("Mount Blanco");
    expect((s.match(/height not mapped/g) ?? []).length).toBe(4);
  });
  it("explains that a mapped summit and the model's highest point are different measures", () => {
    expect(section(doc, "mountains-heading")).toMatch(/different measures/);
    expect(section(doc, "mountains-heading")).toContain("1,767 m");
  });
  it("says what scene.ph says about the river basin, without the unclear-wording note", () => {
    const s = section(doc, "protected-heading");
    expect(s).toContain("scene.ph places all 132 of Quirino's barangays in the Cagayan River Basin");
    expect(s).not.toMatch(/unclear/i);
  });
  it("shows rainy days as Data pending and all 12 months in the table", () => {
    const w = doc.querySelector('[aria-labelledby="weather-heading"]')!;
    expect(squash(w.textContent)).toMatch(/Rainy days a year\s*Data pending/);
    expect(w.querySelectorAll("table tbody tr")).toHaveLength(12);
    expect(RAIN_MONTHS).toHaveLength(12);
    expect(TEMP_MONTHS).toHaveLength(12);
  });
  it("has the heights table, six towns, the town linked", () => {
    const rows = doc.querySelector('[aria-labelledby="heights-heading"]')!.querySelectorAll("table tbody tr");
    expect(rows).toHaveLength(6);
    expect(rows[0].querySelector("a")?.getAttribute("href")).toMatch(/^\/towns\//);
  });
  it("every source mark has a target and every source is marked, in order", () => {
    const targets = [...doc.querySelectorAll("ol.refs li")].map((li) => li.id);
    const marks = [...doc.querySelectorAll("a[aria-label^='Source ']")].map((a) => a.getAttribute("href")!.slice(1));
    expect(new Set(marks).size).toBeGreaterThan(0);
    for (const t of new Set(marks)) expect(targets, t).toContain(t);
    for (const t of targets) expect(marks, t).toContain(t);
    const firstSeen = [...new Set(marks.map((m) => Number(m.replace("ref-", ""))))];
    expect(firstSeen).toEqual([...firstSeen].sort((a, b) => a - b));
  });
});

describe("Land tab, build without land data", () => {
  for (const root of ["dist-pending", "dist-fixture"]) {
    it(`${root}: builds, and the blocks without data show Data pending`, () => {
      const doc = docOf(root, "data-bank/land");
      expect(doc.querySelector("h1")?.textContent).toBe("Land");
      expect(doc.body.textContent).not.toMatch(/\bNaN\b|undefined/);
      for (const id of ["figures-heading", "heights-heading", "rivers-heading", "mountains-heading", "protected-heading", "climate-heading"]) {
        expect(doc.querySelector(`[aria-labelledby="${id}"]`)!.querySelectorAll(".pending").length, `${root} ${id}`).toBeGreaterThan(0);
      }
      expect(doc.querySelectorAll("[data-chart]")).toHaveLength(0);
    });
  }
  it("a river without a whole length shows only the length inside Quirino (checked on the real build)", () => {
    const text = squash(docOf("dist", "data-bank/land").querySelector('[aria-labelledby="rivers-heading"]')!.textContent);
    expect(text).toContain("Tungcab River: 21.5 km inside Quirino.");
  });
});

describe("old Land and climate address", () => {
  it("is a stub forwarding to /data-bank/land/", () => {
    expect(existsSync("dist/data-bank/environmental/index.html")).toBe(true);
    const d = docOf("dist", "data-bank/environmental");
    expect(d.querySelector('meta[http-equiv="refresh"]')?.getAttribute("content")).toMatch(/url=\/data-bank\/land\/$/);
  });
});

describe("links to the Land tab", () => {
  it("the tab bar, the Data menu and the Data Bank card point to /data-bank/land/", () => {
    expect(TABS.find((t) => t.id === "land")?.href).toBe("/data-bank/land/");
    const nav = buildNav(site.nav, data);
    const group = nav.find((n) => n.label === "Data" && "items" in n) as { items: { label: string; href: string }[] };
    expect(group.items.find((i) => i.label === "Land and climate")?.href).toBe("/data-bank/land/");
    expect(docOf("dist", "data-bank").querySelector('main ul.entries a[href="/data-bank/land/"]')?.textContent).toBe("Land and climate");
  });
});
