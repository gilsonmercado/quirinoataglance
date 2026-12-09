// Helpers for the OpenSTAT import: no network. File access is limited to writeLastChecked.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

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
  "psa-openstat-census-2000-2015": "PSA OpenSTAT, 2000 to 2015 censuses",
  "psa-openstat-land-density-2024": "PSA OpenSTAT, 2024 census (land area and density)",
  "psa-openstat-land-area": "DENR Land Management Bureau 2019 masterlist, via PSA",
  "psa-openstat-growth-2024": "PSA OpenSTAT, 2024 census (growth rate)",
  "psa-openstat-household-size-2024": "PSA OpenSTAT, 2024 census (household size)",
  "psa-openstat-urban-2024": "PSA OpenSTAT, 2024 census (urban share)",
};

// Replace the importer's own source rows (adding short_name) and keep every other row as it is.
export function mergeSources(existing: Row[], fresh: Row[], own: Set<string>): Row[] {
  return [
    ...existing.filter((s) => !own.has(s.id)),
    ...fresh.map((s) => ({ ...s, short_name: SHORT_NAMES[s.id] ?? s.short_name ?? "" })),
  ];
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
