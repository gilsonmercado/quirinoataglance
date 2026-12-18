// Land features (rivers, peaks, protected areas, river basin, climate type) read from data/land-features.csv.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { latest, type Dataset } from "./data";

// river_whole_alt: a second, differently measured whole length for a river already listed (same name).
// protected_area_whole: the whole area (km²) of a protected area already listed (same name); the protected_area row holds the part inside Quirino.
export const LAND_KINDS = ["river", "river_whole_alt", "peak", "protected_area", "protected_area_whole", "river_basin", "climate_type"] as const;

export type LandFeature = {
  kind: (typeof LAND_KINDS)[number];
  name: string;
  value: number | null;
  whole: number | null;
  note: string;
  // One or more source ids (separated by ";" in the file); each figure of the row is credited to all of them.
  sources: string[];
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
    sources: (r.source ?? "").split(";").map((x) => x.trim()).filter((x) => x !== ""),
  }));
}

export function checkLandFeatures(rows: LandFeature[], sourceIds: Set<string>): string[] {
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const where = `land-features.csv row ${i + 1}`;
    if (!(LAND_KINDS as readonly string[]).includes(r.kind)) errors.push(`${where}: unknown kind "${r.kind}"`);
    if (r.sources.length === 0) errors.push(`${where}: no source`);
    for (const id of r.sources) if (!sourceIds.has(id)) errors.push(`${where}: unknown source "${id}"`);
    if (!r.name.trim()) errors.push(`${where}: empty name`);
    if (r.value !== null && (Number.isNaN(r.value) || r.value < 0)) errors.push(`${where}: value must be a number of 0 or more`);
    if (r.whole !== null && (Number.isNaN(r.whole) || r.whole < 0)) errors.push(`${where}: whole must be a number of 0 or more`);
    if (r.kind === "river" && r.value !== null && r.whole !== null && r.whole < r.value) {
      errors.push(`${where}: river whole length ${r.whole} is less than the length inside Quirino ${r.value}`);
    }
  });
  const named = (kind: LandFeature["kind"]) => new Set(rows.filter((r) => r.kind === kind).map((r) => r.name));
  for (const [extra, base] of [["river_whole_alt", "river"], ["protected_area_whole", "protected_area"]] as const) {
    const names = named(base);
    rows.forEach((r, i) => {
      if (r.kind === extra && !names.has(r.name)) errors.push(`land-features.csv row ${i + 1}: ${extra} "${r.name}" has no ${base} row of that name`);
    });
  }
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

export type TownHeights = { id: string; name: string; lowest: number | null; average: number | null; highest: number | null };

// The six towns' lowest, average and highest height in metres (file order); null where a town has no figure.
export function townHeights(ds: Dataset): TownHeights[] {
  return ds.places
    .filter((p) => p.type === "municipality")
    .map((t) => ({
      id: t.id,
      name: t.name,
      lowest: latest(ds, t.id, "elevation_lowest_m")?.value ?? null,
      average: latest(ds, t.id, "elevation_average_m")?.value ?? null,
      highest: latest(ds, t.id, "elevation_highest_m")?.value ?? null,
    }));
}

type Ring = number[][];

// Area and centroid of one ring by the shoelace formula, in degrees (a flat reading is fine for a province this small).
function ringArea(ring: Ring): { a: number; x: number; y: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  a /= 2;
  return a === 0 ? { a: 0, x: 0, y: 0 } : { a, x: cx / (6 * a), y: cy / (6 * a) };
}

// The centre of the six town outlines taken together: each polygon's centre weighted by its area (holes subtract).
// This site's own calculation from the simplified outlines in public/geo, rounded to 5 decimals; null if there is no outline.
export function centrePoint(file: string = join(process.cwd(), "public", "geo", "quirino-municipalities.geojson")): { lat: number; lon: number } | null {
  if (!existsSync(file)) return null;
  const fc = JSON.parse(readFileSync(file, "utf8")) as { features?: { geometry?: { type: string; coordinates: unknown } }[] };
  let area = 0;
  let sx = 0;
  let sy = 0;
  for (const f of fc.features ?? []) {
    const g = f.geometry;
    if (!g) continue;
    const polys = (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []) as Ring[][];
    for (const poly of polys) {
      poly.forEach((ring, k) => {
        const r = ringArea(ring);
        const sign = k === 0 ? 1 : -1;
        const w = Math.abs(r.a) * sign;
        area += w;
        sx += r.x * w;
        sy += r.y * w;
      });
    }
  }
  if (area <= 0) return null;
  const round = (n: number) => Math.round(n * 1e5) / 1e5;
  return { lat: round(sy / area), lon: round(sx / area) };
}

// The id of the source that carries scene.ph's reading of OpenStreetMap peaks and rivers.
export const SCENE_MAP_SOURCE = "scene-land-2026";
export const SCENE_OTHER_SOURCE = "scene-land-2026-other";
export const BSWM_SOURCE = "bswm-quirino-arabica";
export const WIKIPEDIA_SOURCE = "wikipedia-quirino";

// How many peaks have a height from scene.ph's map, and how many only from another source (PeakVisor).
export function peakHeightSources(peaks: LandFeature[]): { scene: number; other: number } {
  let scene = 0;
  let other = 0;
  for (const p of peaks) {
    if (p.value === null) continue;
    if (p.sources.includes(SCENE_MAP_SOURCE)) scene += 1;
    else other += 1;
  }
  return { scene, other };
}

// The sentence for the river basin row, built from the sources the row names. Marks follow the sentence.
export function basinSentence(name: string, sources: string[], barangays: number | null): string {
  const fromScene = sources.includes(SCENE_OTHER_SOURCE);
  const head = fromScene
    ? barangays !== null
      ? `scene.ph places all ${barangays.toLocaleString("en-US")} of Quirino's barangays in the ${name}`
      : `scene.ph places Quirino's barangays in the ${name}`
    : `Quirino lies in the ${name}`;
  return sources.includes(WIKIPEDIA_SOURCE) ? `${head}. Wikipedia puts the province in the upper part of the basin.` : `${head}.`;
}

// The sentence for the climate type row, built from the sources the row names.
export function climateSentence(type: string, sources: string[]): string {
  return sources.includes(BSWM_SOURCE)
    ? `The Department of Agriculture's Bureau of Soils and Water Management puts the whole of Quirino in climate ${type}.`
    : `A source lists Quirino in climate ${type}.`;
}
