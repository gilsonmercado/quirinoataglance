import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { isRealDate } from "./officials";

// Counts by age and sex (data/age-sex.csv) and registered voters by age and sex (data/voters.csv).

export const AGE_BANDS = ["0-4", "5-9", "10-14", "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"] as const;
export const VOTER_BANDS = ["18-24", "25-34", "35-49", "50-59", "60+"] as const;

export type AgeSexRow = { place: string; year: number; band: string; men: number; women: number; source: string };
export type VoterRow = { place: string; as_of: string; band: string; men: number; women: number; source: string };

// A data folder without the file simply has no rows yet.
function readRows(dir: string, file: string): Record<string, string>[] {
  const path = join(dir, file);
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  try {
    return parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
  } catch (e) {
    throw new Error(`${file}: ${(e as Error).message}`);
  }
}

// Anything but a plain number (empty, "1,000", "1e3") is NaN, so the checks report it instead of reading it as 0.
const toNumber = (text: string | undefined) => (/^-?\d+(\.\d+)?$/.test(text ?? "") ? Number(text) : Number.NaN);

export function loadAgeSex(dir: string): AgeSexRow[] {
  return readRows(dir, "age-sex.csv").map((r) => ({
    place: r.place ?? "",
    year: toNumber(r.year),
    band: r.band ?? "",
    men: toNumber(r.men),
    women: toNumber(r.women),
    source: r.source ?? "",
  }));
}

export function loadVoters(dir: string): VoterRow[] {
  return readRows(dir, "voters.csv").map((r) => ({
    place: r.place ?? "",
    as_of: r.as_of ?? "",
    band: r.band ?? "",
    men: toNumber(r.men),
    women: toNumber(r.women),
    source: r.source ?? "",
  }));
}

type BandRow = { place: string; band: string; men: number; women: number; source: string };

const isCount = (n: number) => Number.isInteger(n) && n >= 0;

// The checks both files share. `period` is the year or date that, with the place, makes one set of bands.
// Returns the complete, readable sets, so that only those are added up.
function checkBands<T extends BandRow>(
  file: string,
  rows: T[],
  period: (row: T) => string,
  bands: readonly string[],
  placeIds: Set<string>,
  sourceIds: Set<string>,
  errors: string[],
): T[][] {
  const groups = new Map<string, { rows: T[]; seen: Set<string>; sound: boolean }>();
  rows.forEach((r, i) => {
    const where = `${file} row ${i + 1}`;
    const key = `"${r.place}" ${period(r)}`;
    const group = groups.get(key) ?? { rows: [], seen: new Set<string>(), sound: true };
    groups.set(key, group);
    group.rows.push(r);
    const fail = (message: string) => {
      errors.push(`${where}: ${message}`);
      group.sound = false;
    };
    if (!placeIds.has(r.place)) fail(`unknown place "${r.place}"`);
    if (!sourceIds.has(r.source)) fail(`unknown source "${r.source}"`);
    if (!bands.includes(r.band)) fail(`unknown band "${r.band}" (use one of ${bands.join(", ")})`);
    else if (group.seen.has(r.band)) fail(`duplicate band "${r.band}" for ${key}`);
    group.seen.add(r.band);
    for (const column of ["men", "women"] as const) {
      if (!isCount(r[column])) fail(`${column} must be a whole number, 0 or more, with no commas`);
    }
  });
  const complete: T[][] = [];
  for (const [key, group] of groups) {
    const missing = bands.filter((b) => !group.seen.has(b));
    for (const b of missing) errors.push(`${file}: ${key}: missing band "${b}"`);
    if (group.sound && missing.length === 0) complete.push(group.rows);
  }
  return complete;
}

// Error messages, empty when the file is fine.
// `household` is the household_population of a place and year, or null when there is no figure (then the total is not checked).
export function checkAgeSex(
  rows: AgeSexRow[],
  placeIds: Set<string>,
  sourceIds: Set<string>,
  household: (place: string, year: number) => number | null = () => null,
): string[] {
  const errors: string[] = [];
  rows.forEach((r, i) => {
    if (!/^\d{4}$/.test(String(r.year))) errors.push(`age-sex.csv row ${i + 1}: year must be four digits`);
  });
  for (const set of checkBands("age-sex.csv", rows, (r) => String(r.year), AGE_BANDS, placeIds, sourceIds, errors)) {
    const { place, year } = set[0];
    if (!Number.isInteger(year)) continue;
    const total = household(place, year);
    const sum = set.reduce((n, r) => n + r.men + r.women, 0);
    if (total !== null && sum !== total) {
      errors.push(`age-sex.csv: "${place}" ${year}: men and women of all bands add up to ${sum}, but household_population for ${year} is ${total}`);
    }
  }
  return errors;
}

// `registered` is the total of registered voters for a place and year, or null when there is no figure.
export function checkVoters(
  rows: VoterRow[],
  placeIds: Set<string>,
  sourceIds: Set<string>,
  registered: (place: string, year: number) => number | null,
): string[] {
  const errors: string[] = [];
  rows.forEach((r, i) => {
    if (!isRealDate(r.as_of)) errors.push(`voters.csv row ${i + 1}: as_of "${r.as_of}" must be a real date written YYYY-MM-DD`);
  });
  for (const set of checkBands("voters.csv", rows, (r) => r.as_of, VOTER_BANDS, placeIds, sourceIds, errors)) {
    const { place, as_of } = set[0];
    if (!isRealDate(as_of)) continue;
    const year = Number(as_of.slice(0, 4));
    const total = registered(place, year);
    const sum = set.reduce((n, r) => n + r.men + r.women, 0);
    if (total !== null && sum !== total) {
      errors.push(`voters.csv: "${place}" ${as_of}: men and women of all bands add up to ${sum}, but registered_voters for ${year} is ${total}`);
    }
  }
  return errors;
}

// "0-4" -> "Under 5", "5-9" -> "5 to 9", "60+" -> "60 and over"
export function bandLabel(band: string): string {
  if (band === "0-4") return "Under 5";
  return band.endsWith("+") ? `${band.slice(0, -1)} and over` : band.replace("-", " to ");
}
