import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formatReport, pendingReport } from "../scripts/report-pending";
import { loadData, type Indicator } from "../src/lib/data";
import { shownPairs } from "../src/lib/shown";
import { ATLAS_MEASURES, VITAL_INDICATORS, HOME_FIGURES, HOME_TILES, ON_HOLD_INDICATORS, TOWN_INDICATORS, TOWN_TABLE_INDICATORS } from "../src/config/shown";

describe("report:pending", () => {
  const ds = loadData("tests/fixtures/towns");
  const extra: Indicator = { id: "barangay_count", category: "institutional", label: "Barangays", unit: "", decimals: 0, glossary_id: "" };
  const wide = { ...ds, indicators: [...ds.indicators, extra] };

  it("counts only pairs a page shows: province for every indicator, towns for the town page indicators", () => {
    const r = pendingReport(wide);
    const towns = wide.places.filter((p) => p.type === "municipality").length;
    expect(r.total).toBe(wide.indicators.length + towns * TOWN_INDICATORS.filter((id) => wide.indicators.some((i) => i.id === id)).length);
    expect(r.total).toBeLessThan(wide.places.length * wide.indicators.length);
    expect(shownPairs(wide)).toHaveLength(r.total);
  });

  it("never lists a town for an indicator no town page shows", () => {
    const r = pendingReport({ ...wide, observations: [] });
    const labels = [...(r.byCategory.get("institutional")?.entries() ?? [])];
    expect(labels).toEqual([["Quirino", ["Barangays"]]]);
  });

  it("leaves barangays out, so 132 of them do not flood the report", () => {
    const withBarangays = loadData("tests/fixtures/barangays");
    expect(withBarangays.places.some((p) => p.type === "barangay")).toBe(true);
    expect(shownPairs(withBarangays).filter((p) => p.place.type === "barangay")).toEqual([]);
  });

  it("subtracts pairs that have a value and treats an empty value as pending", () => {
    const r = pendingReport(wide);
    const filled = new Set(wide.observations.filter((o) => o.value !== null).map((o) => `${o.place}|${o.indicator}`));
    expect(filled.size).toBeGreaterThan(0);
    expect(r.pending).toBe(r.total - filled.size);
    const first = wide.observations.find((o) => o.value !== null)!;
    const label = wide.indicators.find((i) => i.id === first.indicator)!.label;
    const place = wide.places.find((p) => p.id === first.place)!.name;
    const cat = wide.indicators.find((i) => i.id === first.indicator)!.category;
    expect(r.byCategory.get(cat)!.get(place) ?? []).not.toContain(label);
    const empty = pendingReport({ ...wide, observations: [] });
    expect(empty.pending).toBe(empty.total);
    expect(formatReport(empty)).toContain(`TOTAL: ${empty.total} of ${empty.total}`);
  });
});

describe("shown-pairs rule stays in step with the pages", () => {
  it("homepage, Atlas and Towns table figures are all covered by the rule", () => {
    for (const m of ATLAS_MEASURES) expect(TOWN_INDICATORS).toContain(m.indicator);
    for (const id of TOWN_TABLE_INDICATORS) expect(TOWN_INDICATORS).toContain(id);
    for (const id of VITAL_INDICATORS) expect(TOWN_INDICATORS).toContain(id);
    // homepage figures are province figures, and the province shows every indicator
    expect(HOME_FIGURES.length).toBeGreaterThan(0);
  });
  it("every homepage tile figure is a defined indicator that is not on hold", () => {
    const defined = loadData().indicators.map((i) => i.id);
    const figures = HOME_TILES.flatMap((t) => t.figures ?? []);
    expect(figures.length).toBeGreaterThan(0);
    for (const { indicator } of figures) {
      expect(defined, indicator).toContain(indicator);
      expect(ON_HOLD_INDICATORS, indicator).not.toContain(indicator);
    }
  });
  it("pages take their indicator ids from the shared config, not their own literals", () => {
    for (const f of ["src/pages/towns/[town].astro", "src/pages/towns/index.astro", "src/pages/atlas.astro", "src/pages/index.astro"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toContain("config/shown");
      expect(src, f).not.toMatch(/indicator[s]?=\{?\[?"/);
    }
  });
});

describe("on-hold indicators", () => {
  it("age percentages are defined but neither shown nor counted as missing; the counts are shown", () => {
    const ds = loadData();
    const ids = shownPairs(ds).map((p) => p.indicator.id);
    for (const id of ["age_under15_pct", "age_15_64_pct", "age_65plus_pct"]) {
      expect(ds.indicators.some((i) => i.id === id)).toBe(true);
      expect(ids).not.toContain(id);
    }
    for (const id of ["age_under15_count", "age_15_64_count", "age_65plus_count"]) expect(ids).toContain(id);
  });
});
