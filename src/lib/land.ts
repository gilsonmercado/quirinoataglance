// Land features (rivers, peaks, protected areas, river basin, climate type) read from data/land-features.csv.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export const LAND_KINDS = ["river", "peak", "protected_area", "river_basin", "climate_type"] as const;

export type LandFeature = {
  kind: (typeof LAND_KINDS)[number];
  name: string;
  value: number | null;
  whole: number | null;
  note: string;
  source: string;
};

const num = (s: string | undefined): number | null => {
  const t = (s ?? "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

export function defaultLandFile(): string {
  return join(process.cwd(), "data", "land-features.csv");
}

// A missing file gives no rows, so the page shows "Data pending".
export function loadLandFeatures(file: string = defaultLandFile()): LandFeature[] {
  if (!existsSync(file)) return [];
  const raw = parse(readFileSync(file, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true }) as Record<string, string>[];
  return raw.map((r) => ({
    kind: r.kind as LandFeature["kind"],
    name: r.name ?? "",
    value: num(r.value),
    whole: num(r.whole),
    note: r.note ?? "",
    source: r.source ?? "",
  }));
}

export function checkLandFeatures(rows: LandFeature[], sourceIds: Set<string>): string[] {
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const where = `land-features.csv row ${i + 1}`;
    if (!(LAND_KINDS as readonly string[]).includes(r.kind)) errors.push(`${where}: unknown kind "${r.kind}"`);
    if (!sourceIds.has(r.source)) errors.push(`${where}: unknown source "${r.source}"`);
    if (!r.name.trim()) errors.push(`${where}: empty name`);
    if (r.value !== null && (Number.isNaN(r.value) || r.value < 0)) errors.push(`${where}: value must be a number of 0 or more`);
    if (r.whole !== null && (Number.isNaN(r.whole) || r.whole < 0)) errors.push(`${where}: whole must be a number of 0 or more`);
    if (r.kind === "river" && r.value !== null && r.whole !== null && r.whole < r.value) {
      errors.push(`${where}: river whole length ${r.whole} is less than the length inside Quirino ${r.value}`);
    }
  });
  return errors;
}

// Rivers and peaks by value, largest first; rows without a value come last. Other kinds keep file order.
export function featuresOf(rows: LandFeature[], kind: LandFeature["kind"], n?: number): LandFeature[] {
  let out = rows.filter((r) => r.kind === kind);
  if (kind === "river" || kind === "peak") {
    out = out
      .map((r, i) => ({ r, i }))
      .sort((a, b) => {
        if (a.r.value === null && b.r.value === null) return a.i - b.i;
        if (a.r.value === null) return 1;
        if (b.r.value === null) return -1;
        return b.r.value - a.r.value || a.i - b.i;
      })
      .map((x) => x.r);
  }
  return n === undefined ? out : out.slice(0, n);
}
