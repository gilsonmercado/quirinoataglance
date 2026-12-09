import { describe, expect, it } from "vitest";
import { formatReport, pendingReport } from "../scripts/report-pending";
import { loadData } from "../src/lib/data";

describe("report:pending", () => {
  const ds = loadData("tests/fixtures/towns");

  it("counts every place and indicator pair, and subtracts those with a value", () => {
    const r = pendingReport(ds);
    expect(r.total).toBe(ds.places.length * ds.indicators.length);
    const filled = new Set(ds.observations.filter((o) => o.value !== null).map((o) => `${o.place}|${o.indicator}`));
    expect(r.pending).toBe(r.total - filled.size);
    expect(filled.size).toBeGreaterThan(0);
  });

  it("treats an empty value as pending and never lists a filled pair", () => {
    const first = ds.observations.find((o) => o.value !== null)!;
    const label = ds.indicators.find((i) => i.id === first.indicator)!.label;
    const place = ds.places.find((p) => p.id === first.place)!.name;
    const r = pendingReport(ds);
    const cat = ds.indicators.find((i) => i.id === first.indicator)!.category;
    expect(r.byCategory.get(cat)!.get(place) ?? []).not.toContain(label);
    const empty = pendingReport({ ...ds, observations: [] });
    expect(empty.pending).toBe(empty.total);
    expect(formatReport(empty)).toContain(`TOTAL: ${empty.total} of ${empty.total}`);
  });
});
