import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type Place = { id: string; name: string; type: string; psgc: string };
export type Indicator = {
  id: string;
  category: string;
  label: string;
  unit: string;
  decimals: number;
  glossary_id: string;
};
export type Source = { id: string; name: string; url: string; licence: string };
export type Observation = {
  place: string;
  indicator: string;
  year: number;
  value: number | null;
  source: string;
  licence: string;
};
export type Dataset = {
  places: Place[];
  indicators: Indicator[];
  sources: Source[];
  observations: Observation[];
};

const DEFAULT_DIR = "data";
const PENDING = "Data pending";

function readRows(dir: string, file: string): Record<string, string>[] {
  const text = readFileSync(join(dir, file), "utf8");
  return parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
}

// Empty or non-numeric text is null, never 0 or NaN.
function toNumber(text: string): number | null {
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function loadData(dir: string = DEFAULT_DIR): Dataset {
  return {
    places: readRows(dir, "places.csv") as Place[],
    indicators: readRows(dir, "indicators.csv").map((r) => ({
      ...r,
      decimals: Number(r.decimals || 0),
    })) as Indicator[],
    sources: readRows(dir, "sources.csv") as Source[],
    observations: readRows(dir, "observations.csv").map((r) => ({
      place: r.place,
      indicator: r.indicator,
      year: Number(r.year),
      value: toNumber(r.value),
      source: r.source,
      licence: r.licence,
    })),
  };
}

export function series(ds: Dataset, place: string, indicator: string) {
  return ds.observations
    .filter((o) => o.place === place && o.indicator === indicator)
    .map((o) => ({ year: o.year, value: o.value }))
    .sort((a, b) => a.year - b.year);
}

export function latest(ds: Dataset, place: string, indicator: string) {
  const rows = ds.observations
    .filter((o) => o.place === place && o.indicator === indicator && o.value !== null)
    .sort((a, b) => b.year - a.year);
  const o = rows[0];
  return o ? { year: o.year, value: o.value as number, source: o.source } : null;
}

export function formatValue(value: number | null, indicatorId: string, ds: Dataset): string {
  if (value === null || value === undefined || Number.isNaN(value)) return PENDING;
  const ind = ds.indicators.find((i) => i.id === indicatorId);
  const decimals = ind?.decimals ?? 0;
  const text = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const unit = ind?.unit ?? "";
  if (!unit) return text;
  return unit === "%" ? `${text}%` : `${text} ${unit}`;
}

export function validate(dir: string = DEFAULT_DIR): string[] {
  const errors: string[] = [];
  let ds: Dataset;
  let raw: Record<string, string>[];
  try {
    ds = loadData(dir);
    raw = readRows(dir, "observations.csv");
  } catch (e) {
    return [`${dir}: cannot load data: ${(e as Error).message}`];
  }
  const places = new Set(ds.places.map((p) => p.id));
  const indicators = new Set(ds.indicators.map((i) => i.id));
  const sources = new Set(ds.sources.map((s) => s.id));
  const seen = new Set<string>();
  raw.forEach((r, i) => {
    const where = `observations.csv row ${i + 1}`;
    if (!places.has(r.place)) errors.push(`${where}: unknown place "${r.place}"`);
    if (!indicators.has(r.indicator)) errors.push(`${where}: unknown indicator "${r.indicator}"`);
    if (!sources.has(r.source)) errors.push(`${where}: unknown source "${r.source}"`);
    if (!/^\d{4}$/.test(r.year)) errors.push(`${where}: invalid year "${r.year}"`);
    if (r.value !== "" && toNumber(r.value) === null) {
      errors.push(`${where}: non-numeric value "${r.value}"`);
    }
    const key = `${r.place}|${r.indicator}|${r.year}`;
    if (seen.has(key)) {
      errors.push(`${where}: duplicate (place, indicator, year) ${r.place}, ${r.indicator}, ${r.year}`);
    }
    seen.add(key);
  });
  return errors;
}
