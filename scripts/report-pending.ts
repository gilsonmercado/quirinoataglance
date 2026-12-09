import { pathToFileURL } from "node:url";
import { CATEGORIES, loadData, type Dataset } from "../src/lib/data";
import { shownPairs } from "../src/lib/shown";

export type PendingReport = {
  total: number;
  pending: number;
  // category -> place name -> indicator labels with no value
  byCategory: Map<string, Map<string, string[]>>;
  counts: Map<string, { pending: number; total: number }>;
};

// A shown place and indicator pair is pending when it has no observation with a value.
// "Shown" comes from the same rule the pages use (src/lib/shown.ts).
export function pendingReport(ds: Dataset): PendingReport {
  const have = new Set(ds.observations.filter((o) => o.value !== null).map((o) => `${o.place}|${o.indicator}`));
  const pairs = shownPairs(ds);
  const report: PendingReport = { total: 0, pending: 0, byCategory: new Map(), counts: new Map() };
  const categories = [...CATEGORIES, ...ds.indicators.map((i) => i.category).filter((c) => !CATEGORIES.includes(c))];
  for (const category of new Set(categories)) {
    const inCategory = pairs.filter((p) => p.indicator.category === category);
    if (inCategory.length === 0) continue;
    const places = new Map<string, string[]>();
    const count = { pending: 0, total: inCategory.length };
    for (const { place, indicator } of inCategory) {
      if (have.has(`${place.id}|${indicator.id}`)) continue;
      count.pending += 1;
      const label = indicator.unit === "text" ? `${indicator.label} (text fact)` : indicator.label;
      places.set(place.name, [...(places.get(place.name) ?? []), label]);
    }
    report.byCategory.set(category, places);
    report.counts.set(category, count);
    report.total += count.total;
    report.pending += count.pending;
  }
  return report;
}

export function formatReport(r: PendingReport): string {
  const lines: string[] = ["Data pending: figures the site shows that have no value", ""];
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
