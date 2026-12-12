// Parsers and checks for registered births and deaths. No network, no files.
import { parse } from "csv-parse/sync";
import { numberOrBlank, pxValue } from "./openstat-economy";
import { parseTable, findOnce, childrenOf, checkSameNames, checkSum, num } from "./openstat-parse";

export const SRC_BIRTHS = "psa-openstat-births";
export const SRC_DEATHS = "psa-openstat-deaths";

export const VITAL_SOURCES = [
  {
    id: SRC_BIRTHS,
    name: "PSA OpenSTAT, registered births by the mother's usual residence, as published. This site leaves out the year still under way",
  },
  {
    id: SRC_DEATHS,
    name: "PSA OpenSTAT, registered deaths by usual residence, as published. This site leaves out the year still under way",
  },
];

export const TOWNS = ["Aglipay", "Cabarroguis", "Diffun", "Maddela", "Nagtipunan", "Saguday"];
export const FIRST_YEAR = 2013;
const PROVINCE = "QUIRINO";
const PROVINCE_DEPTH = 4;

// The births series table writes the first dot of the province row as an ellipsis character.
const dotted = (label: string) => label.replace(/^…/, "...");

// The province's both-sexes figure for each year of a table with a column per year and sex.
export function vitalSeries(csv: string, table = "series"): Map<number, number> {
  const recs: string[][] = parse(csv, { bom: true, skip_empty_lines: true });
  const [header, ...body] = recs;
  if (!header || header.length < 2) throw new Error(`${table} table has no header`);
  const years = header.flatMap((h, j) => {
    const m = /^(\d{4}) Both Sexes$/.exec(h);
    return m ? [{ year: Number(m[1]), j }] : [];
  });
  if (years.length === 0) throw new Error(`${table} table: expected columns like "2013 Both Sexes", found none`);
  const hits = body.filter((r) => {
    const m = /^(\.*)(.*)$/.exec(dotted(r[0]))!;
    return m[1].length === PROVINCE_DEPTH && m[2].trim() === PROVINCE;
  });
  if (hits.length !== 1) throw new Error(`${table} table: expected "${PROVINCE}" at province level exactly once, found ${hits.length}`);
  const out = new Map<number, number>();
  for (const { year, j } of years) {
    const v = numberOrBlank(hits[0][j] ?? "", table, `"${PROVINCE}", column "${header[j]}"`);
    if (v !== null) out.set(year, v);
  }
  return out;
}

export type VitalLatest = { province: Record<string, number>; towns: { name: string; values: Record<string, number> }[] };

// The province row and its six towns of a latest-year table. `columns` maps a key to the exact csv header.
export function vitalLatest(csv: string, columns: Record<string, string>): VitalLatest {
  const rows = parseTable(csv);
  const i = findOnce(rows, PROVINCE, PROVINCE_DEPTH);
  const kids = childrenOf(rows, i).towns;
  if (kids.length !== TOWNS.length) throw new Error(`towns under ${PROVINCE}: expected ${TOWNS.length}, found ${kids.length}`);
  checkSameNames("births and deaths table", kids, TOWNS);
  const pick = (row: (typeof rows)[number]) => Object.fromEntries(Object.entries(columns).map(([key, col]) => [key, num(row, col)]));
  for (const col of Object.values(columns)) checkSum(col, rows[i], kids);
  return { province: pick(rows[i]), towns: kids.map((t) => ({ name: t.name, values: pick(t) })) };
}

// Series years plus the latest-year table's one year (series wins). No gaps from 2013; the year still under way is left out.
export function joinYears(series: Map<number, number>, latest: { year: number; value: number }, today: string): Map<number, number> {
  const thisYear = Number(today.slice(0, 4));
  const all = new Map(series);
  if (!all.has(latest.year)) all.set(latest.year, latest.value);
  const years = [...all.keys()].filter((y) => y < thisYear).sort((a, b) => a - b);
  if (years.length === 0 || years[0] !== FIRST_YEAR) throw new Error(`births and deaths: the years must start in ${FIRST_YEAR}, found ${years[0] ?? "none"}`);
  for (let k = 1; k < years.length; k++) {
    if (years[k] !== years[k - 1] + 1) throw new Error(`births and deaths: year ${years[k - 1] + 1} is missing between ${years[k - 1]} and ${years[k]}`);
  }
  return new Map(years.map((y) => [y, all.get(y)!]));
}

export type VitalTable = "birthsSeries" | "deathsSeries" | "births" | "deaths";

// What each table calls itself, from the TITLE= line of its px format. The latest-year titles carry the year.
// The deaths table has no year in TITLE=, only in DESCRIPTION=, so that is where its year is read.
const META: Record<VitalTable, { title: RegExp; year?: "title" | "description" }> = {
  birthsSeries: { title: /^Number of Registered Live Births by Sex and by Usual Residence of Mother \(Region, Province and Highly Urbanized City\), Philippines: January - December \d{4}-\d{4} by / },
  deathsSeries: { title: /^Number of Registered Death by Usual Residence and Sex by / },
  births: {
    title: /^Number of Registered Live Births by Place of Occurence, Usual Residence of Mother, Sex of the Child, and by Region,\s+Province, and City\/Municipality, Philippines: \d{4} by /,
    year: "title",
  },
  deaths: {
    title: /^Number of Registered Total Deaths, Maternal Deaths, and Infant Deaths by Place of Usual Residence and Place of Occurrence by /,
    year: "description",
  },
};

// Stops when the title or unit changed. Returns the year of a latest-year table.
export function checkVitalMeta(table: VitalTable, px: string): number | undefined {
  const want = META[table];
  const title = pxValue(px, "TITLE", table);
  if (!want.title.test(title)) throw new Error(`${table} table: unexpected title "${title}" (expected to match ${want.title})`);
  const units = pxValue(px, "UNITS", table);
  if (units !== "Counts") throw new Error(`${table} table: unexpected unit "${units}" (expected "Counts")`);
  if (!want.year) return undefined;
  const text = want.year === "title" ? title : pxValue(px, "DESCRIPTION", table);
  const m = /Philippines: (\d{4})(?: by |$)/.exec(text);
  if (!m) throw new Error(`${table} table: no year after "Philippines:" in the ${want.year}: "${text}"`);
  return Number(m[1]);
}

// A warning when the series table already holds the latest year but with another value than the latest-year
// table's province figure. The series value is kept; null when there is nothing to report.
export function seriesDisagreement(label: string, series: Map<number, number>, latest: { year: number; value: number }): string | null {
  const s = series.get(latest.year);
  if (s === undefined || s === latest.value) return null;
  return `WARNING ${label} ${latest.year}: the series table says ${s} but the latest-year table says ${latest.value}. The chart and key figure use ${s}; the town table adds up to ${latest.value}. Check with PSA before publishing.`;
}
