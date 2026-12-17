import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "csv-parse/sync";
import { checkImages, type ImageCredit } from "./images";
import { checkHistory, loadHistory } from "./history";
import { checkStories, loadStories } from "./stories";
import { checkLeaders, loadLeaders } from "./officials";
import { CENSUS_DATES } from "../config/census";
import { checkLandFeatures, loadLandFeatures } from "./land";
import { checkOsmNames, loadOsmNames, OSM_NAMED_KINDS } from "./osm";
import { checkAgeSex, checkVoters, loadAgeSex, loadVoters } from "./people";

// parent is the town id of a barangay; empty (or no column at all) for the province and towns.
export type Place = { id: string; name: string; type: string; psgc: string; parent?: string };
export type Indicator = {
  id: string;
  category: string;
  label: string;
  unit: string;
  decimals: number;
  glossary_id: string;
};
export type Source = { id: string; name: string; url: string; licence: string; short_name?: string };
export type Observation = {
  place: string;
  indicator: string;
  year: number;
  value: number | null;
  source: string;
  licence: string;
};
export type GlossaryEntry = { id: string; term: string; definition: string };
export type Document = { title: string; year: string; url: string; description: string };
export type Dataset = {
  places: Place[];
  indicators: Indicator[];
  sources: Source[];
  images: ImageCredit[];
  observations: Observation[];
};

// Tests point this at a fixture directory with QUIRINO_DATA_DIR.
export const defaultDir = () => process.env.QUIRINO_DATA_DIR || "data";
const PENDING = "Data pending";
const HTTP_RE = /^https?:\/\/\S+$/i;
const NUMBER_RE = /^-?\d+(\.\d+)?$/;
export const CATEGORIES = ["economic", "social", "infrastructure", "environmental", "institutional", "other"];
// other_province (another province, such as Batanes) is for comparisons only: no page, not part of Quirino.
const PLACE_TYPES = ["province", "municipality", "barangay", "other_province"];
const PSGC_RE = /^\d{10}$/;

function readRows(dir: string, file: string): Record<string, string>[] {
  const text = readFileSync(join(dir, file), "utf8");
  try {
    return parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
  } catch (e) {
    throw new Error(`${file}: ${(e as Error).message}`);
  }
}

// Empty or non-numeric text is null, never 0 or NaN.
function toNumber(text: string): number | null {
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function loadData(dir: string = defaultDir()): Dataset {
  return {
    places: readRows(dir, "places.csv") as Place[],
    indicators: readRows(dir, "indicators.csv").map((r) => ({
      ...r,
      decimals: Number(r.decimals || 0),
    })) as Indicator[],
    sources: readRows(dir, "sources.csv") as Source[],
    images: readRows(dir, "images.csv") as ImageCredit[],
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

export function loadGlossary(dir: string = defaultDir()): GlossaryEntry[] {
  return readRows(dir, "glossary.csv") as GlossaryEntry[];
}

export function loadDocuments(dir: string = defaultDir()): Document[] {
  return readRows(dir, "documents.csv") as Document[];
}

export function series(ds: Dataset, place: string, indicator: string) {
  return ds.observations
    .filter((o) => o.place === place && o.indicator === indicator)
    .map((o) => ({ year: o.year, value: o.value, source: o.source, licence: o.licence }))
    .sort((a, b) => a.year - b.year);
}

export type SourceGroup = { source: string; licence: string; years: number[] };

// One group per distinct (source, licence) among the years that have a value, so every year shown
// keeps its own source. Pending years carry no source and are left out.
export function sourceGroups(points: { year: number; value: number | null; source: string; licence: string }[]): SourceGroup[] {
  const groups = new Map<string, SourceGroup>();
  for (const p of [...points].sort((a, b) => a.year - b.year)) {
    if (p.value === null) continue;
    const key = `${p.source}|${p.licence}`;
    const g = groups.get(key) ?? { source: p.source, licence: p.licence, years: [] };
    g.years.push(p.year);
    groups.set(key, g);
  }
  return [...groups.values()];
}

// Three or more years in a row read as a range ("1987–2025"); others are listed. Years must be ascending.
export function formatYears(years: number[]): string {
  const runs: number[][] = [];
  for (const y of years) {
    const run = runs.at(-1);
    if (run && y === run.at(-1)! + 1) run.push(y);
    else runs.push([y]);
  }
  return runs.map((r) => (r.length > 2 ? `${r[0]}–${r.at(-1)}` : r.join(", "))).join(", ");
}

// The single province place. validate() guarantees exactly one, so a missing one is a data error.
export function provinceOf(ds: Dataset): Place {
  const p = ds.places.find((x) => x.type === "province");
  if (!p) throw new Error("places.csv has no province");
  return p;
}

export function latest(ds: Dataset, place: string, indicator: string) {
  const rows = ds.observations
    .filter((o) => o.place === place && o.indicator === indicator && o.value !== null)
    .sort((a, b) => b.year - a.year);
  const o = rows[0];
  return o ? { year: o.year, value: o.value as number, source: o.source, licence: o.licence } : null;
}

export function formatValue(value: number | null, indicatorId: string, ds: Dataset): string {
  const { number, unit } = formatParts(value, indicatorId, ds);
  if (!unit) return number;
  return unit === "%" ? `${number}%` : `${number} ${unit}`;
}

// The number and the unit apart, so a card can set the unit small. Pending is a number part with no unit.
export function formatParts(value: number | null, indicatorId: string, ds: Dataset): { number: string; unit: string } {
  if (value === null || value === undefined || Number.isNaN(value)) return { number: PENDING, unit: "" };
  const ind = ds.indicators.find((i) => i.id === indicatorId);
  const decimals = ind?.decimals ?? 0;
  const number = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return { number, unit: ind?.unit ?? "" };
}

// True when the card label already names the unit, so it need not be repeated under the number.
export function labelSaysUnit(label: string, unit: string): boolean {
  const l = label.toLowerCase();
  const u = unit.toLowerCase();
  if (!u) return true;
  if (l.includes(u)) return true;
  if (u === "persons" && /\b(people|persons)\b/.test(l)) return true;
  if (u.includes("km²") && /square kilomet/.test(l)) return u === "km²" || /\bper\b/.test(l);
  return false;
}

// Compact licence wording for cards. The full text stays on the Sources page.
export function shortLicence(licence: string): string {
  const m = licence.match(/^No licence stated by ([^;]+?)(?:;|$)/i);
  return m ? `none stated by ${m[1]}` : licence;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Today as YYYY-MM-DD in local time. The importer writes it and the build compares against it.
export function todayIso(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// null when fine, otherwise the problem in words (the caller names the file).
export function lastCheckedProblem(text: string, today: string = todayIso()): string | null {
  const t = text.trim();
  const m = ISO_DATE_RE.exec(t);
  if (!m) return `must hold one date written YYYY-MM-DD, found "${t}"`;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return `"${t}" is not a real calendar date`;
  }
  if (t > today) return `"${t}" is in the future (today is ${today})`;
  return null;
}

export function loadLastChecked(dir: string = defaultDir()): string {
  return readFileSync(join(dir, "last-checked.txt"), "utf8").trim();
}

// "2026-12-09" -> "9 December 2026"
export function formatLongDate(iso: string): string {
  const m = ISO_DATE_RE.exec(iso);
  if (!m) throw new Error(`not an ISO date: ${iso}`);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

// Photos live under src/assets/photos, relative to the project root.
export const PHOTOS_DIR = "src/assets/photos";

// The folder the site is published from. Its officials.csv must exist; fixture folders may leave it out.
export const REAL_DATA_DIR = "data";

export function validate(dir: string = defaultDir(), photosDir: string = PHOTOS_DIR, realDir: string = REAL_DATA_DIR): string[] {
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
  const dupes = (file: string, ids: string[]) => {
    const s = new Set<string>();
    ids.forEach((id, i) => {
      if (s.has(id)) errors.push(`${file} row ${i + 1}: duplicate id "${id}"`);
      s.add(id);
    });
  };
  dupes("places.csv", ds.places.map((p) => p.id));
  dupes("indicators.csv", ds.indicators.map((x) => x.id));
  dupes("sources.csv", ds.sources.map((x) => x.id));
  const towns = new Set(ds.places.filter((p) => p.type === "municipality").map((p) => p.id));
  const psgcs = new Set<string>();
  ds.places.forEach((p, i) => {
    const where = `places.csv row ${i + 1}`;
    if (!PLACE_TYPES.includes(p.type)) errors.push(`${where}: invalid type "${p.type}"`);
    if (p.psgc) {
      if (psgcs.has(p.psgc)) errors.push(`${where}: duplicate psgc "${p.psgc}"`);
      psgcs.add(p.psgc);
    }
    if (p.type !== "barangay") return;
    if (!p.parent) errors.push(`${where}: barangay "${p.id}": parent is empty`);
    else if (!towns.has(p.parent)) errors.push(`${where}: barangay "${p.id}": parent "${p.parent}" is not a municipality id`);
    else if (!p.id.startsWith(`${p.parent}-`) || p.id === `${p.parent}-`) {
      errors.push(`${where}: barangay id "${p.id}" must start with "${p.parent}-"`);
    }
    if (!PSGC_RE.test(p.psgc ?? "")) errors.push(`${where}: barangay "${p.id}": psgc must be 10 digits, found "${p.psgc ?? ""}"`);
  });
  const provinces = ds.places.filter((p) => p.type === "province").length;
  if (provinces !== 1) errors.push(`places.csv: exactly one province is required, found ${provinces}`);
  ds.sources.forEach((s, i) => {
    if (!HTTP_RE.test(s.url ?? "")) errors.push(`sources.csv row ${i + 1}: url must start with http:// or https://`);
  });
  readRows(dir, "sources.csv").forEach((r, i) => {
    if (r.short_name !== undefined && /[\r\n]/.test(r.short_name)) {
      errors.push(`sources.csv row ${i + 1}: short_name must be one line of text`);
    }
  });
  try {
    loadDocuments(dir).forEach((d, i) => {
      if (!HTTP_RE.test(d.url ?? "")) errors.push(`documents.csv row ${i + 1}: url must start with http:// or https://`);
    });
  } catch (e) {
    errors.push(`documents.csv: cannot load: ${(e as Error).message}`);
  }
  readRows(dir, "indicators.csv").forEach((r, i) => {
    const where = `indicators.csv row ${i + 1}`;
    if (!CATEGORIES.includes(r.category)) errors.push(`${where}: invalid category "${r.category}"`);
    if (!/^\d+$/.test(r.decimals ?? "")) {
      errors.push(`${where}: invalid decimals "${r.decimals}"`);
    }
  });
  let glossary: GlossaryEntry[] = [];
  try {
    glossary = loadGlossary(dir);
  } catch (e) {
    errors.push(`glossary.csv: cannot load: ${(e as Error).message}`);
  }
  dupes("glossary.csv", glossary.map((g) => g.id));
  const glossaryIds = new Set(glossary.map((g) => g.id));
  readRows(dir, "indicators.csv").forEach((r, i) => {
    if (r.glossary_id && !glossaryIds.has(r.glossary_id)) {
      errors.push(`indicators.csv row ${i + 1}: glossary_id "${r.glossary_id}" not found in glossary.csv`);
    }
  });
  const seen = new Set<string>();
  raw.forEach((r, i) => {
    const where = `observations.csv row ${i + 1}`;
    if (!places.has(r.place)) errors.push(`${where}: unknown place "${r.place}"`);
    if (!indicators.has(r.indicator)) errors.push(`${where}: unknown indicator "${r.indicator}"`);
    if (r.source !== "" && !sources.has(r.source)) errors.push(`${where}: unknown source "${r.source}"`);
    if (!/^\d{4}$/.test(r.year)) errors.push(`${where}: invalid year "${r.year}"`);
    if (r.value !== "") {
      if (!NUMBER_RE.test(r.value)) errors.push(`${where}: non-numeric value "${r.value}"`);
      if (!r.source) errors.push(`${where}: value present but source is empty`);
      if (!r.licence) errors.push(`${where}: value present but licence is empty`);
    }
    const key = `${r.place}|${r.indicator}|${r.year}`;
    if (seen.has(key)) {
      errors.push(`${where}: duplicate (place, indicator, year) ${r.place}, ${r.indicator}, ${r.year}`);
    }
    seen.add(key);
  });
  // A census year without a date in CENSUS_DATES is dropped from the census table, so say so instead of hiding it.
  const provinceId = ds.places.find((p) => p.type === "province")?.id;
  raw.forEach((r, i) => {
    if (r.place === provinceId && r.indicator === "population" && r.value !== "" && /^\d{4}$/.test(r.year) && !(Number(r.year) in CENSUS_DATES)) {
      errors.push(`observations.csv row ${i + 1}: population for ${r.year} has no census date, so the census table would leave it out. Add ${r.year} and the date people were counted to CENSUS_DATES in src/config/census.ts`);
    }
  });
  ds.images.forEach((img, i) => {
    const where = `images.csv row ${i + 1} (${img.file || "no file"})`;
    if (!img.file) errors.push(`${where}: file is empty`);
    else if (/[/\\]|\.\./.test(img.file)) errors.push(`${where}: file must be a plain file name (no "/", "\\" or ".."): ${img.file}`);
    for (const f of ["licence_url", "source_url"] as const) {
      if (!img[f]) errors.push(`${where}: ${f} is empty`);
      else if (!HTTP_RE.test(img[f])) errors.push(`${where}: ${f} must start with http:// or https://`);
    }
  });
  // File present, free licence, author, alt and unique ids.
  errors.push(...checkImages(ds.images, existsSync(photosDir) ? readdirSync(photosDir) : []));
  // officials.csv is checked when present; only the real data folder must have it (fixture folders skip it).
  if (!existsSync(join(dir, "officials.csv"))) {
    if (resolve(dir) === resolve(realDir)) {
      errors.push("officials.csv: file is missing (it lists the elected leaders: place, office, name, party, source, as_of)");
    }
  } else {
    try {
      errors.push(...checkLeaders(loadLeaders(dir), places, [...towns], sources));
    } catch (e) {
      errors.push(`officials.csv: cannot load: ${(e as Error).message}`);
    }
  }
  // history.csv: same rule as officials.csv.
  if (!existsSync(join(dir, "history.csv"))) {
    if (resolve(dir) === resolve(realDir)) {
      errors.push("history.csv: file is missing (it lists history events and culture entries: kind, date, title, text, source)");
    }
  } else {
    try {
      errors.push(...checkHistory(loadHistory(dir), [...sources]));
    } catch (e) {
      errors.push(`history.csv: cannot load: ${(e as Error).message}`);
    }
  }
  // stories.csv: same rule as history.csv.
  if (!existsSync(join(dir, "stories.csv"))) {
    if (resolve(dir) === resolve(realDir)) {
      errors.push("stories.csv: file is missing (it lists the featured places: id, title, text, image, source, source_url)");
    }
  } else {
    try {
      errors.push(...checkStories(loadStories(dir), ds.images.map((i) => i.id), [...sources]));
    } catch (e) {
      errors.push(`stories.csv: cannot load: ${(e as Error).message}`);
    }
  }
  // osm-names.csv is optional: without it the page says "Data pending" for the lists.
  try {
    errors.push(...checkOsmNames(loadOsmNames(dir), sources, new Set(OSM_NAMED_KINDS)));
  } catch (e) {
    errors.push(`osm-names.csv: cannot load: ${(e as Error).message}`);
  }
  // land-features.csv is optional: without it the Land tab says "Data pending".
  try {
    errors.push(...checkLandFeatures(loadLandFeatures(join(dir, "land-features.csv")), sources));
  } catch (e) {
    errors.push(`land-features.csv: cannot load: ${(e as Error).message}`);
  }
  // age-sex.csv and voters.csv are optional: without them the loaders give no rows and the site says "Data pending".
  const figure = (indicator: string) => (place: string, year: number) =>
    ds.observations.find((o) => o.place === place && o.indicator === indicator && o.year === year)?.value ?? null;
  try {
    errors.push(...checkAgeSex(loadAgeSex(dir), places, sources, figure("household_population")));
  } catch (e) {
    errors.push(`age-sex.csv: cannot load: ${(e as Error).message}`);
  }
  try {
    errors.push(...checkVoters(loadVoters(dir), places, sources, figure("registered_voters")));
  } catch (e) {
    errors.push(`voters.csv: cannot load: ${(e as Error).message}`);
  }
  try {
    const problem = lastCheckedProblem(readFileSync(join(dir, "last-checked.txt"), "utf8"));
    if (problem) errors.push(`last-checked.txt: ${problem}`);
  } catch {
    errors.push("last-checked.txt: file is missing (it holds the date the figures were last checked, YYYY-MM-DD)");
  }
  return errors;
}
