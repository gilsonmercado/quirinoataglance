import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { basinSentence, centrePoint, climateSentence, loadLandFeatures, peakHeightSources, townHeights, type LandFeature } from "../src/lib/land";
import { buildNav } from "../src/lib/nav";
import { site } from "../src/config/site";
import { TABS } from "../src/config/tabs";
import { RAIN_MONTHS, TEMP_MONTHS } from "../src/config/shown";
import { steTabSuite } from "./setup/ste";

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
    // The climate type itself is from the soils bureau: only the station sentence says "not checked".
    const typeLine = [...doc.querySelectorAll('[aria-labelledby="climate-heading"] p')].find((p) => p.textContent!.includes("Type III"))!;
    expect(typeLine.textContent).not.toContain("not checked");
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
  it("lists rivers from the data: the count line, whole length only where known, each with its own marks", () => {
    const s = section(doc, "rivers-heading");
    expect(s).toContain("scene.ph counts 15 rivers. This page lists these 8.");
    expect(s).toMatch(/Cagayan River: 102\.3 km inside Quirino, 521\.5 km in all\[\d+\]\. A second source gives about 505 km\[\d+\]\. The two lengths differ because the length depends on how people measure the river\./);
    expect(s).toMatch(/Dumatata River: 47\.6 km inside Quirino\[\d+\]\./);
    expect(s).not.toContain("Dumatata River: 47.6 km inside Quirino, ");
  });
  it("the two Cagayan lengths carry different marks, to scene.ph and to Wikipedia's Cagayan River page", () => {
    const li = [...doc.querySelectorAll('[aria-labelledby="rivers-heading"] li')].find((l) => l.textContent!.startsWith("Cagayan River:"))!;
    const hrefs = [...li.querySelectorAll("a[aria-label^='Source ']")].map((x) => x.getAttribute("href")!.slice(1));
    expect(hrefs).toHaveLength(2);
    expect(hrefs[0]).not.toBe(hrefs[1]);
    const urls = hrefs.map((h) => doc.getElementById(h)!.querySelector("a")!.getAttribute("href"));
    expect(urls).toEqual(["https://scene.ph/atlas/quirino", "https://en.wikipedia.org/wiki/Cagayan_River"]);
  });
  it("lists peaks: Dialanese with three sources, Difun and Dumapata from PeakVisor, the others height not mapped", () => {
    const items = [...doc.querySelectorAll('[aria-labelledby="mountains-heading"] ul li')].map((l) => squash(l.textContent));
    const find = (n: string) => items.find((t) => t.startsWith(n))!;
    expect(find("Mount Dialanese")).toMatch(/^Mount Dialanese: 1,808 m\[\d+\], \[\d+\], \[\d+\]$/);
    expect(find("Mount Difun")).toMatch(/^Mount Difun: 836 m\[\d+\]$/);
    expect(find("Mount Dumapata")).toMatch(/^Mount Dumapata: 659 m\[\d+\]$/);
    expect(find("Mount Blanco")).toMatch(/^Mount Blanco: height not mapped/);
    expect(find("Mount Katgipsipan")).toMatch(/^Mount Katgipsipan: height not mapped/);
    const li = [...doc.querySelectorAll('[aria-labelledby="mountains-heading"] ul li')].find((l) => l.textContent!.startsWith("Mount Difun"))!;
    const target = doc.getElementById(li.querySelector("a")!.getAttribute("href")!.slice(1))!;
    expect(target.querySelector("a")!.getAttribute("href")).toBe("https://peakvisor.com/adm/quirino.html");
  });
  it("counts scene.ph heights apart from PeakVisor heights, and credits OpenStreetMap only for scene.ph", () => {
    const s = section(doc, "mountains-heading");
    expect(s).toContain("scene.ph lists 6 named peaks in Quirino. Of these, 2 have a mapped height. PeakVisor gives heights for 2 more.");
    expect(s).toContain("OpenStreetMap contributors mapped the scene.ph peaks.");
    expect(s).not.toContain("mapped the peaks");
    expect(s).not.toContain("mapped height, in metres");
  });
  it("explains that a mapped summit and the model's highest point are different measures", () => {
    expect(section(doc, "mountains-heading")).toMatch(/measure different things/);
    expect(section(doc, "mountains-heading")).toContain("1,767 m");
  });
  it("says what scene.ph says about the river basin, without the unclear-wording note", () => {
    const s = section(doc, "protected-heading");
    expect(s).toContain("scene.ph places all 132 of Quirino's barangays in the Cagayan River Basin. Wikipedia puts the province in the upper part of the basin.");
    expect(s).not.toMatch(/unclear/i);
  });
  it("states Casecnan's whole area from Republic Act No. 11038, with Protected Planet as a second credit", () => {
    const p = [...doc.querySelectorAll('[aria-labelledby="protected-heading"] p')].find((x) => x.textContent!.includes("Republic Act No. 11038"))!;
    expect(squash(p.textContent)).toMatch(/Casecnan Protected Landscape as covering about 862\.47 km², across Quirino, Nueva Vizcaya and Aurora\.\[\d+\], \[\d+\]/);
    const urls = [...p.querySelectorAll("a[aria-label^='Source ']")].map((a) => doc.getElementById(a.getAttribute("href")!.slice(1))!.querySelector("a")!.getAttribute("href"));
    expect(urls).toEqual(["https://www.lawphil.net/statutes/repacts/ra2018/ra_11038_2018.html", "https://www.protectedplanet.net/61479"]);
    expect(section(doc, "protected-heading")).toContain("scene.ph gives about 203.45 km² of it as lying inside Quirino.");
    expect(p.textContent).not.toContain("not checked");
    const inside = [...doc.querySelectorAll('[aria-labelledby="protected-heading"] p')].find((x) => x.textContent!.includes("lying inside Quirino"))!;
    expect(inside.textContent).toContain("not checked by this site");
  });
  it("credits the climate type to the soils bureau, not scene.ph", () => {
    const p = [...doc.querySelectorAll('[aria-labelledby="climate-heading"] p')].find((x) => x.textContent!.includes("Type III"))!;
    expect(squash(p.textContent)).toContain("Bureau of Soils and Water Management puts the whole of Quirino in climate Type III");
    const url = doc.getElementById(p.querySelector("a")!.getAttribute("href")!.slice(1))!.querySelector("a")!.getAttribute("href");
    expect(url).toBe("https://www.bswm.da.gov.ph/wp-content/uploads/QUIRINO_SUITABILITY_ARABICA.pdf");
  });
  it("names the Casiguran station as scene.ph's statement, with scene.ph's mark", () => {
    const p = [...doc.querySelectorAll('[aria-labelledby="climate-heading"] p')].find((x) => x.textContent!.includes("Casiguran"))!;
    expect(squash(p.textContent)).toContain("scene.ph names the station of the Philippine Atmospheric, Geophysical and Astronomical Services Administration (PAGASA) at Casiguran, 51 km away, as the nearest.");
    const url = doc.getElementById(p.querySelector("a")!.getAttribute("href")!.slice(1))!.querySelector("a")!.getAttribute("href");
    expect(url).toBe("https://scene.ph/atlas/quirino");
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

const row = (kind: LandFeature["kind"], value: number | null, sources: string[]): LandFeature => ({ kind, name: "X", value, whole: null, note: "", sources });
describe("credit sentences follow the sources named in the row", () => {
  it("counts peak heights by where the height comes from", () => {
    const peaks = [row("peak", 1, ["scene-land-2026"]), row("peak", 2, ["peakvisor-quirino"]), row("peak", 3, ["wikipedia-quirino", "scene-land-2026"]), row("peak", null, ["scene-land-2026"])];
    expect(peakHeightSources(peaks)).toEqual({ scene: 2, other: 1 });
  });
  it("basin: Wikipedia sentence only with the Wikipedia id, scene.ph only with its id", () => {
    expect(basinSentence("Basin", ["scene-land-2026-other", "wikipedia-quirino"], 132)).toBe("scene.ph places all 132 of Quirino's barangays in the Basin. Wikipedia puts the province in the upper part of the basin.");
    expect(basinSentence("Basin", ["scene-land-2026-other", "peakvisor-quirino"], 132)).toBe("scene.ph places all 132 of Quirino's barangays in the Basin.");
    expect(basinSentence("Basin", ["wikipedia-quirino"], null)).toBe("Quirino lies in the Basin. Wikipedia puts the province in the upper part of the basin.");
    expect(basinSentence("Basin", ["other-source"], null)).toBe("Quirino lies in the Basin.");
  });
  it("climate: the Bureau sentence only with the BSWM id", () => {
    expect(climateSentence("Type III", ["bswm-quirino-arabica"])).toContain("Bureau of Soils and Water Management puts the whole of Quirino in climate Type III");
    expect(climateSentence("Type III", ["scene-land-2026-other"])).toBe("A source lists Quirino in climate Type III.");
    expect(climateSentence("Type III", ["scene-land-2026-other"])).not.toContain("Bureau");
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
    expect(text).toMatch(/Tungcab River: 21\.5 km inside Quirino\[\d+\]\./);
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

describe("Sources page counts the land feature rows", () => {
  it("a source used only by land-features.csv does not read 'Not used for figures.'", () => {
    const doc = docOf("dist", "sources");
    const entry = (id: string) => squash(doc.getElementById(id)!.textContent);
    const rows = loadLandFeatures("data/land-features.csv").filter((r) => r.value !== null || r.whole !== null || r.kind === "river_basin" || r.kind === "climate_type");
    const landOnly = ["ra-11038-lawphil", "protected-planet-casecnan", "bswm-quirino-arabica", "wikipedia-quirino", "peakvisor-quirino", "wikipedia-cagayan-river", "scene-land-2026-other"];
    for (const id of landOnly) {
      const n = rows.filter((r) => r.sources.includes(id)).length;
      expect(n, id).toBeGreaterThan(0);
      expect(entry(id), id).not.toContain("Not used for figures");
      expect(entry(id), id).toContain(`Supplies ${n} ${n === 1 ? "figure" : "figures"}`);
    }
    // scene-land-2026 also supplies one observation, the river count.
    const sceneRows = rows.filter((r) => r.sources.includes("scene-land-2026")).length;
    expect(entry("scene-land-2026")).toContain(`Supplies ${sceneRows + 1} figures`);
  });
});
steTabSuite("data-bank/land");
