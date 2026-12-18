// Helpers for the OpenSTAT import: no network. File access is limited to writeLastChecked.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { slugify } from "../src/lib/barangays";

export type TableRow = { label: string; name: string; dots: number; values: Record<string, number> };

// PXWeb csv: first column is the geographic label (indentation by leading dots), the rest are numbers.
export function parseTable(csv: string, opts: { decimals?: boolean } = {}): TableRow[] {
  const recs: string[][] = parse(csv, { bom: true, skip_empty_lines: true });
  const [header, ...body] = recs;
  if (!header || header.length < 2) throw new Error("table has no header");
  return body.map((r, i) => {
    if (r.length !== header.length) throw new Error(`row ${i + 2}: expected ${header.length} columns, found ${r.length}`);
    const label = r[0];
    const m = /^(\.*)(.*)$/.exec(label)!;
    const values: Record<string, number> = {};
    header.slice(1).forEach((h, j) => {
      const text = r[j + 1].trim();
      if (opts.decimals) {
        if (!/^-?\d+(\.\d+)?$/.test(text)) throw new Error(`row ${i + 2} "${label}", column "${h}": "${text}" is not a number`);
      } else if (!/^\d+$/.test(text)) {
        throw new Error(`row ${i + 2} "${label}", column "${h}": "${text}" is not an integer`);
      }
      values[h] = Number(text);
    });
    return { label, name: m[2].trim(), dots: m[1].length, values };
  });
}

// A column value, or an error naming the column and row (headers can change between releases).
export function num(row: TableRow, col: string): number {
  const v = row.values[col];
  if (v === undefined) throw new Error(`column "${col}" not found for row "${row.name}"`);
  return v;
}

// The towns a table lists must be exactly the towns we know.
export function checkSameNames(table: string, towns: TableRow[], known: string[]) {
  const listed = towns.map((t) => t.name).sort().join(", ");
  const want = [...known].sort().join(", ");
  if (listed !== want) throw new Error(`${table}: towns listed (${listed}) differ from places.csv (${want})`);
}

// Towns must add up to the province for one column (hundredths, so no float noise).
export function checkSum(col: string, province: TableRow, towns: TableRow[]) {
  const c = (n: number) => Math.round(n * 100);
  const sum = towns.reduce((s, t) => s + c(num(t, col)), 0);
  if (sum !== c(num(province, col))) {
    throw new Error(`${col}: town sum ${sum / 100} != province ${num(province, col)}`);
  }
}

// Index of the single row with this name at exactly this depth.
export function findOnce(rows: TableRow[], name: string, dots: number): number {
  const hits = rows.flatMap((r, i) => (r.name === name && r.dots === dots ? [i] : []));
  if (hits.length !== 1) throw new Error(`expected "${name}" at depth ${dots} exactly once, found ${hits.length}`);
  return hits[0];
}

// Rows listed under the province at `idx`, up to the next row at the same or a shallower depth.
export function childrenOf(rows: TableRow[], idx: number) {
  const depth = rows[idx].dots;
  const kids: TableRow[] = [];
  for (let i = idx + 1; i < rows.length && rows[i].dots > depth; i++) kids.push(rows[i]);
  return {
    towns: kids.filter((k) => k.dots === depth + 2),
    barangays: kids.filter((k) => k.dots === depth + 4),
  };
}

export const POP = "Total Population";
export const HH = "Number of Households";

export function checkTownSum(province: TableRow, towns: TableRow[]) {
  for (const col of [POP, HH]) {
    const sum = towns.reduce((s, t) => s + t.values[col], 0);
    if (sum !== province.values[col]) {
      throw new Error(`${col}: town sum ${sum} != province ${province.values[col]}`);
    }
  }
}

export type TownBarangays = { town: TableRow; barangays: TableRow[] };

// Each barangay row (4 dots below the province) belongs to the nearest town row (2 dots below) above it.
export function barangaysByTown(rows: TableRow[], provinceIdx: number): TownBarangays[] {
  const depth = rows[provinceIdx].dots;
  const groups: TownBarangays[] = [];
  for (let i = provinceIdx + 1; i < rows.length && rows[i].dots > depth; i++) {
    const row = rows[i];
    if (row.dots === depth + 2) groups.push({ town: row, barangays: [] });
    else if (row.dots === depth + 4) {
      const group = groups.at(-1);
      if (!group) throw new Error(`barangay "${row.name}" has no town above it`);
      group.barangays.push(row);
    }
  }
  return groups;
}

// The barangays must be complete, add up to their town, and have distinct URL parts within it.
export function checkBarangays(groups: TownBarangays[], expectedTotal: number): void {
  const total = groups.reduce((s, g) => s + g.barangays.length, 0);
  if (total !== expectedTotal) {
    const each = groups.map((g) => `${g.town.name} ${g.barangays.length}`).join(", ");
    throw new Error(`barangays: found ${total}, expected ${expectedTotal} (${each})`);
  }
  for (const { town, barangays } of groups) {
    for (const col of [POP, HH]) {
      const sum = barangays.reduce((s, b) => s + num(b, col), 0);
      if (sum !== num(town, col)) throw new Error(`${town.name}, ${col}: barangay sum ${sum} != town ${num(town, col)}`);
    }
    const slugs = new Map<string, string>();
    for (const b of barangays) {
      const slug = slugify(b.name);
      const other = slugs.get(slug);
      if (other !== undefined) throw new Error(`${town.name}: barangays "${other}" and "${b.name}" both make "${slug}"`);
      slugs.set(slug, b.name);
    }
  }
}

// json-stat2 category index: codes in row order. Labels must line up with the csv rows, or we stop.
export function codeIndex(js: any, labels: string[]): string[] {
  const cat = js?.dimension?.["Geographic Location"]?.category;
  const codes: string[] = Array.isArray(cat?.index) ? cat.index : Object.keys(cat?.index ?? {});
  if (codes.length !== labels.length) throw new Error(`code list (${codes.length}) does not match csv rows (${labels.length})`);
  codes.forEach((c, i) => {
    if (cat.label?.[c] !== labels[i]) {
      throw new Error(`code ${c} label "${cat.label?.[c]}" does not match csv row "${labels[i]}"`);
    }
  });
  return codes;
}

export type Row = Record<string, string>;

// Drop previously imported rows (by source id) and append the fresh ones.
export function mergeRows(existing: Row[], fresh: Row[], ownSources: Set<string>): Row[] {
  return [...existing.filter((r) => !ownSources.has(r.source)), ...fresh];
}

// Short one-line names for the cards, keyed by source id. The full table title stays in `name`.
export const SHORT_NAMES: Record<string, string> = {
  "psa-openstat-popcen-2024": "PSA OpenSTAT, 2024 census",
  "psa-openstat-counts-2024": "PSA OpenSTAT, counted from the 2024 table",
  "psa-openstat-census-2020": "PSA OpenSTAT, 2020 census",
  "psa-openstat-town-pop-2020": "PSA OpenSTAT, 2020 census (towns)",
  "psa-openstat-census-2000-2015": "PSA OpenSTAT, 2000 to 2015 censuses",
  "psa-openstat-land-density-2024": "PSA OpenSTAT, 2024 census (land area and density)",
  "psa-openstat-land-area": "DENR Land Management Bureau 2019 masterlist, via PSA",
  "psa-openstat-growth-2024": "PSA OpenSTAT, 2024 census (growth rate)",
  "psa-openstat-household-size-2024": "PSA OpenSTAT, 2024 census (household size)",
  "psa-openstat-urban-2024": "PSA OpenSTAT, 2024 census (urban share)",
  "psa-openstat-age-2024": "PSA OpenSTAT, 2024 census (age)",
  "psa-openstat-age-2020": "PSA OpenSTAT, 2020 census (age)",
  "psa-openstat-yearbook-2007": "PSA Statistical Yearbook, 2007 census",
  "psa-openstat-ppa-2025": "PSA Provincial Product Accounts",
  "psa-openstat-poverty-2023": "PSA poverty statistics",
  "psa-openstat-crops": "PSA crop statistics",
  "psa-openstat-animals-fish": "PSA animal and fish statistics",
  "psa-openstat-births": "PSA births",
  "psa-openstat-deaths": "PSA deaths",
};

// Replace the importer's own source rows (adding short_name) and keep every other row as it is.
// Our own rows replace the old ones where the first of them stood, so the file keeps its order (/sources/ lists
// sources in file order). Rows that were not there before go at the end. Rows of other writers stay where they are.
export function mergeSources(existing: Row[], fresh: Row[], own: Set<string>): Row[] {
  const next = new Map(fresh.map((s) => [s.id, { ...s, short_name: SHORT_NAMES[s.id] ?? s.short_name ?? "" }]));
  const out: Row[] = [];
  const placed = new Set<string>();
  for (const s of existing) {
    if (!own.has(s.id)) out.push(s);
    else if (next.has(s.id) && !placed.has(s.id)) {
      out.push(next.get(s.id)!);
      placed.add(s.id);
    }
  }
  for (const [id, s] of next) if (!placed.has(id)) out.push(s);
  return out;
}

const q = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export function toCsv(cols: string[], rows: Row[]): string {
  return [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c] ?? "")).join(","))].join("\n") + "\n";
}

// Land area is not a 2024 figure. The table's own source note (in the json-stat2 response) credits the
// DENR Land Management Bureau, 2019 Masterlist of Land Areas of Cities and Municipalities.
export const LAND_AREA_YEAR = 2019;
export const LAND_AREA_SOURCE_NAME =
  'Land area per Land Management Bureau, Department of Environment and Natural Resources, 2019 Masterlist of Land Areas of Cities and Municipalities, as published in PSA OpenSTAT table "Population, Land Area, Population Density, and Percent Change in Population Density by Region, Province/Highly Urbanized City, and City/Municipality: 2015, 2020, and 2024"';

// The importer's last step: record the day the figures were fetched. Same text on a re-run the same day.
export function writeLastChecked(dir: string, isoDate: string): void {
  writeFileSync(join(dir, "last-checked.txt"), `${isoDate}\n`);
}

// ---- Age structure (head counts, both sexes) ----
export type AgeGroups = { total: number; groups: Record<string, number> };
export type AgeSpec = { under15: string[]; age15_64: string[]; age65plus: string[] };

// Published five-year group labels, as each table spells them.
export const AGE_SPEC_2024: AgeSpec = {
  under15: ["Under 5", "5 - 9", "10 - 14"],
  age15_64: ["15 - 19", "20 - 24", "25 - 29", "30 - 34", "35 - 39", "40 - 44", "45 - 49", "50 - 54", "55 - 59", "60 - 64"],
  age65plus: ["65 - 69", "70 - 74", "75 - 79", "80 - 84", "85 and over"],
};
export const AGE_SPEC_2020: AgeSpec = {
  under15: ["Below 5", "5-9", "10-14"],
  age15_64: ["15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64"],
  age65plus: ["65-69", "70-74", "75-79", "80 years old and over"],
};

const wholeNumber = (text: string, where: string): number => {
  if (!/^\d+$/.test(text.trim())) throw new Error(`${where}: "${text}" is not an integer`);
  return Number(text.trim());
};

// 2024 table: one row per age group and place (long). Only the "....<province>" row of each group counts.
export function ageGroups2024(csv: string, province: string): AgeGroups {
  const recs: string[][] = parse(csv, { bom: true, skip_empty_lines: true });
  const [header, ...body] = recs;
  const iAge = header.indexOf("Age Group");
  const iGeo = header.indexOf("Geographic Location");
  const iVal = header.indexOf("Both Sexes");
  if (iAge < 0 || iGeo < 0 || iVal < 0) throw new Error(`age table 2024: expected columns Age Group, Geographic Location, Both Sexes; found ${header.join(", ")}`);
  const seen = new Map<string, number[]>();
  for (const r of body) {
    const m = /^(\.*)(.*)$/.exec(r[iGeo])!;
    if (m[1].length !== 4 || m[2].trim() !== province) continue;
    seen.set(r[iAge], [...(seen.get(r[iAge]) ?? []), wholeNumber(r[iVal], `age table 2024, ${r[iAge]}`)]);
  }
  if (seen.size === 0) throw new Error(`age table 2024: no row for ${province}`);
  const groups: Record<string, number> = {};
  for (const [k, v] of seen) {
    if (v.length !== 1) throw new Error(`age table 2024: "${province}" for "${k}" expected exactly once, found ${v.length}`);
    groups[k] = v[0];
  }
  const { ["All Ages"]: total, ...rest } = groups;
  if (total === undefined) throw new Error("age table 2024: no All Ages row");
  return { total, groups: rest };
}

// 2020 table: one row per parameter and place, columns "Both Sexes <age group>" (wide).
export function ageGroups2020(csv: string, province: string, parameter: string): AgeGroups {
  const recs: string[][] = parse(csv, { bom: true, skip_empty_lines: true });
  const [header, ...body] = recs;
  const hits = body.filter((r) => {
    const m = /^(\.*)(.*)$/.exec(r[1] ?? "")!;
    return r[0] === parameter && m[1].length === 4 && m[2].trim() === province;
  });
  if (hits.length !== 1) throw new Error(`age table 2020: "${province}" with parameter "${parameter}" expected exactly once, found ${hits.length}`);
  const row = hits[0];
  const groups: Record<string, number> = {};
  let total: number | undefined;
  header.forEach((h, j) => {
    const m = /^Both Sexes (.+)$/.exec(h);
    if (!m) return;
    const v = wholeNumber(row[j], `age table 2020, ${h}`);
    if (m[1] === "All Ages") total = v;
    else groups[m[1]] = v;
  });
  if (total === undefined) throw new Error("age table 2020: no Both Sexes All Ages column");
  return { total, groups };
}

// Sum the published five-year groups into three broad groups, and check them against the published total.
export function broadAges(a: AgeGroups, spec: AgeSpec) {
  const all = [...spec.under15, ...spec.age15_64, ...spec.age65plus];
  for (const k of Object.keys(a.groups)) if (!all.includes(k)) throw new Error(`age table has a group this site does not know: "${k}"`);
  for (const k of all) if (a.groups[k] === undefined) throw new Error(`age table lacks the group "${k}"`);
  const sum = (ks: string[]) => ks.reduce((s, k) => s + a.groups[k], 0);
  const out = { under15: sum(spec.under15), age15_64: sum(spec.age15_64), age65plus: sum(spec.age65plus) };
  const added = out.under15 + out.age15_64 + out.age65plus;
  if (added !== a.total) throw new Error(`age groups add up to ${added} but the table's published total is ${a.total}`);
  return { ...out, total: a.total };
}

// ---- 2007 census population, from the Philippine Statistical Yearbook table (values like 163610.00, dots for blanks) ----
// Returns the province's 2007 population. The province row (4 dots) must exist once, its values for the
// other census years must equal what is already imported (`known`, by year), and the 2007 value must be an integer.
export function yearbookPopulation(csv: string, province: string, known: Record<number, number>): number {
  const recs: string[][] = parse(csv, { bom: true, skip_empty_lines: true });
  const [header, ...body] = recs;
  if (!header || header.length < 2) throw new Error("yearbook table has no header");
  const hits = body.filter((r) => {
    const m = /^(\.*)(.*)$/.exec(r[0] ?? "")!;
    return m[1].length === 4 && m[2].trim() === province;
  });
  if (hits.length !== 1) throw new Error(`yearbook table: expected "${province}" at depth 4 exactly once, found ${hits.length}`);
  const row = hits[0];
  const cell = (year: number): number => {
    const col = `Population ${year}`;
    const j = header.indexOf(col);
    if (j < 0) throw new Error(`yearbook table: column "${col}" not found`);
    const text = (row[j] ?? "").trim();
    if (!/^\d+(\.0+)?$/.test(text)) throw new Error(`yearbook table, ${year}: "${text}" is not an integer`);
    return Number(text);
  };
  for (const [y, v] of Object.entries(known)) {
    const got = cell(Number(y));
    if (got !== v) throw new Error(`yearbook table ${y} population for ${province}: ${got} differs from the figure already imported (${v})`);
  }
  return cell(2007);
}

// ---- Match published rows to our places by PSGC code, never by name ----
export type CodedRow = { code: string; name: string };
// A row whose code is not one of ours is returned in `unmatched` (renamed, split or merged places), not dropped.
export function matchByPsgc<T extends CodedRow>(items: T[], places: Row[]): { matched: { id: string; item: T }[]; unmatched: T[] } {
  const byCode = new Map(places.filter((p) => p.psgc).map((p) => [p.psgc, p.id]));
  const matched: { id: string; item: T }[] = [];
  const unmatched: T[] = [];
  for (const item of items) {
    const id = byCode.get(item.code);
    if (id === undefined) unmatched.push(item);
    else matched.push({ id, item });
  }
  return { matched, unmatched };
}
