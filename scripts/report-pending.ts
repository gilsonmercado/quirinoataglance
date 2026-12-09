import { pathToFileURL } from "node:url";
import { CATEGORIES, loadData, type Dataset } from "../src/lib/data";

export type PendingReport = {
  total: number;
  pending: number;
  // category -> place name -> indicator labels with no value
  byCategory: Map<string, Map<string, string[]>>;
  counts: Map<string, { pending: number; total: number }>;
};

// An indicator is pending for a place when it has no observation with a value.
export function pendingReport(ds: Dataset): PendingReport {
  const have = new Set(ds.observations.filter((o) => o.value !== null).map((o) => `${o.place}|${o.indicator}`));
  const report: PendingReport = { total: 0, pending: 0, byCategory: new Map(), counts: new Map() };
  const categories = [...CATEGORIES, ...ds.indicators.map((i) => i.category).filter((c) => !CATEGORIES.includes(c))];
  for (const category of new Set(categories)) {
    const indicators = ds.indicators.filter((i) => i.category === category);
    if (indicators.length === 0) continue;
    const places = new Map<string, string[]>();
    const count = { pending: 0, total: 0 };
    for (const place of ds.places) {
      const missing = indicators
        .filter((i) => !have.has(`${place.id}|${i.id}`))
        .map((i) => (i.unit === "text" ? `${i.label} (text fact)` : i.label));
      count.total += indicators.length;
      count.pending += missing.length;
      if (missing.length > 0) places.set(place.name, missing);
    }
    report.byCategory.set(category, places);
    report.counts.set(category, count);
    report.total += count.total;
    report.pending += count.pending;
  }
  return report;
}

export function formatReport(r: PendingReport): string {
  const lines: string[] = ["Data pending: indicators with no value", ""];
  for (const [category, places] of r.byCategory) {
    const c = r.counts.get(category)!;
    lines.push(`== ${category} (${c.pending} of ${c.total} pending) ==`);
    if (places.size === 0) lines.push("  nothing pending");
    for (const [place, labels] of places) {
      lines.push(`  ${place}:`);
      for (const label of labels) lines.push(`    - ${label}`);
    }
    lines.push("");
  }
  lines.push("Summary");
  for (const [category, c] of r.counts) lines.push(`  ${category}: ${c.pending} of ${c.total} pending`);
  lines.push(`  TOTAL: ${r.pending} of ${r.total} place-and-indicator values pending, ${r.total - r.pending} filled`);
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(formatReport(pendingReport(loadData())));
}
