// Parsers and checks for the economy, poverty and harvest tables. No network, no files.
import { parse } from "csv-parse/sync";
import { slugify } from "../src/lib/barangays";

export const SRC_PPA = "psa-openstat-ppa-2025";
export const SRC_POVERTY = "psa-openstat-poverty-2023";
export const SRC_CROPS = "psa-openstat-crops";

export const ECONOMY_SOURCES = [
  {
    id: SRC_PPA,
    name: 'PSA OpenSTAT, Provincial Product Accounts, tables "Gross Domestic Product by Province and HUC", "Gross Domestic Product by Province and HUC, Growth Rates", "Per Capita Gross Domestic Product by Province and HUC" and "Gross Domestic Product by Industry, Province and HUC". Size of the economy, per person and by industry are at current prices; growth is at constant 2018 prices, as published. This site converted thousand pesos to million pesos (size and industries) and rounded them and the pesos per person to whole numbers',
  },
  {
    id: SRC_POVERTY,
    name: 'PSA OpenSTAT, table "Annual Per Capita Poverty Threshold and Poverty Incidence Among Population with Measures of Precision, by Region and Province: 2018, 2021, and 2023". Poverty incidence among population, as published. PSA\'s footnotes on Quirino advise caution: the 2015 estimate rests on a very small sample, and the 2015 and 2018 estimates have a coefficient of variation above 20%',
  },
  {
    id: SRC_CROPS,
    name: 'PSA OpenSTAT, table "Palay and Corn: Volume of Production in Metric Tons by Ecosystem/Croptype, Quarter, Semester, Region and Province". Annual palay and corn production in metric tons, as published; this site leaves out the year still under way',
  },
];

const records = (csv: string): string[][] => parse(csv, { bom: true, skip_empty_lines: true });

// "....Quirino a/, b/, c/" is Quirino: leading dots show depth, trailing marks point to footnotes.
const placeName = (label: string) => label.replace(/^\.+/, "").replace(/(\s+(r\d+|[a-z0-9]+\/),?)+$/, "").trim();

// PSA writes ".." where there is no figure and "/s" where it is suppressed. Anything else that is not a
// plain number (such as a mark added to one) stops the import, so a year cannot vanish unnoticed.
const BLANKS = ["", "..", "/s"];
function numberOrBlank(text: string, where: string): number | null {
  const t = text.trim();
  if (BLANKS.includes(t)) return null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`table, ${where}: "${t}" is not a number or a known blank`);
  return Number(t);
}

function column(header: string[], name: string): number {
  const i = header.indexOf(name);
  if (i < 0) throw new Error(`table: expected a column "${name}", found ${header.slice(0, 4).join(", ")}, ...`);
  return i;
}

// One province row of a table with a column per year; `column` captures the year from a column header.
export function valuesByYear(
  csv: string,
  opts: { province: string; column: RegExp; key?: { header: string; value: string } },
): Map<number, number> {
  const [header, ...body] = records(csv);
  const years = header.flatMap((h, j) => {
    const m = opts.column.exec(h);
    return m ? [{ year: Number(m[1]), j }] : [];
  });
  if (years.length === 0) throw new Error(`table: expected a column matching ${opts.column}, found none`);
  const iGeo = column(header, "Geolocation");
  const iKey = opts.key ? column(header, opts.key.header) : -1;
  const hits = body.filter((r) => placeName(r[iGeo]) === opts.province && (!opts.key || r[iKey] === opts.key.value));
  const what = opts.key ? `"${opts.province}" with ${opts.key.header} "${opts.key.value}"` : `"${opts.province}"`;
  if (hits.length !== 1) throw new Error(`table: expected a row for ${what} exactly once, found ${hits.length}`);
  const out = new Map<number, number>();
  for (const { year, j } of years) {
    const v = numberOrBlank(hits[0][j], `${what}, column "${header[j]}"`);
    if (v !== null) out.set(year, v);
  }
  return out;
}

export type Sector = { sector: string; value: number };

// Every industry the table lists for the province, for one year, in thousand pesos.
export function sectorValues(csv: string, province: string, year: number): Sector[] {
  const [header, ...body] = records(csv);
  const iSector = column(header, "Sector");
  const iGeo = column(header, "Geolocation");
  const iYear = column(header, `At Current Prices ${year}`);
  const rows = body.filter((r) => placeName(r[iGeo]) === province);
  if (rows.length === 0) throw new Error(`industry table: no row for "${province}"`);
  const seen = new Set<string>();
  return rows.flatMap((r) => {
    const sector = r[iSector];
    if (seen.has(sector)) throw new Error(`industry table: "${sector}" is listed twice for "${province}"`);
    seen.add(sector);
    const value = numberOrBlank(r[iYear], `"${sector}", column "${header[iYear]}"`);
    return value === null ? [] : [{ sector, value }];
  });
}

export const sectorIndicatorId = (sector: string) => `gdp_industry_${slugify(sector).replace(/-/g, "_")}`;

// A year still under way is not a full harvest, even if the table already has a number for it.
export function completeYears(values: Map<number, number>, today: string): Map<number, number> {
  const thisYear = Number(today.slice(0, 4));
  return new Map([...values].filter(([year]) => year < thisYear));
}

// GDP (thousand pesos) divided by GDP per person (pesos) must come out near the population.
export function checkGdpUnit(gdpThousand: number, perPerson: number, population: number): void {
  const implied = (gdpThousand * 1000) / perPerson;
  if (!(Math.abs(implied - population) <= population * 0.15)) {
    throw new Error(`GDP unit check: GDP ${gdpThousand} (read as thousand pesos) / per person ${perPerson} = ${Math.round(implied)} people, but the population is ${population}`);
  }
}

export const SECTOR_COUNT = 16;

export function checkSectors(sectors: Sector[], gdpThousand: number): void {
  if (sectors.length !== SECTOR_COUNT) throw new Error(`industry table: expected ${SECTOR_COUNT} sectors with a figure, found ${sectors.length}`);
  const sum = sectors.reduce((s, x) => s + x.value, 0);
  if (!(Math.abs(sum - gdpThousand) <= gdpThousand * 0.005)) {
    throw new Error(`the sectors add up to ${sum}, more than 0.5% away from GDP ${gdpThousand} (thousand pesos)`);
  }
}

export type EconomyCsv = { gdp: string; growth: string; perPerson: string; sectors: string; poverty: string; crops: string };

// What each table calls itself and its unit, from the TITLE= and UNITS= lines of its px format (the csv has
// neither). Titles are matched in part, so a new year in the poverty or harvest title is not an error.
const TABLE_META: Record<keyof EconomyCsv, { title: RegExp; units: string }> = {
  gdp: { title: /^Gross Domestic Product by Province and HUC by /, units: "In Thousand Philippine Pesos" },
  growth: { title: /^Gross Domestic Product by Province and HUC, Growth Rates by /, units: "In Percent" },
  perPerson: { title: /^Per Capita Gross Domestic Product by Province and HUC by /, units: "In Philippine Peso" },
  sectors: { title: /^Gross Domestic Product by Industry, Province and HUC by /, units: "In Thousand Philippine Pesos" },
  poverty: {
    title: /Poverty Incidence Among Population/,
    units: "Threshold (in Php), Poverty Incidence, Coefficient of Variation, Standard Error, Confidence Interval (in percent)",
  },
  crops: { title: /Volume of Production in Metric Tons/, units: "metric tons" },
};

// A px line reads KEY="text"; a long text is split into several quoted pieces.
function pxValue(px: string, key: string, table: string): string {
  const m = new RegExp(`^${key}=((?:\\s*"[^"]*")+)\\s*;`, "m").exec(px);
  if (!m) throw new Error(`${table} table: no ${key} line in the px response`);
  return [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]).join("");
}

export function checkTableMeta(table: keyof EconomyCsv, px: string): void {
  const want = TABLE_META[table];
  const title = pxValue(px, "TITLE", table);
  if (!want.title.test(title)) throw new Error(`${table} table: unexpected title "${title}" (expected to match ${want.title})`);
  const units = pxValue(px, "UNITS", table);
  if (units !== want.units) throw new Error(`${table} table: unexpected unit "${units}" (expected "${want.units}")`);
}
export type Figure = { indicator: string; year: number; value: number; source: string };

// All the province's economy figures, converted to the units the site shows. Throws if any check fails.
export function economyFigures(csv: EconomyCsv, opts: { province: string; population2024: number; today: string }) {
  const { province } = opts;
  const read = (name: string, text: string, col: RegExp, crop?: string) => {
    const key = crop ? { header: "Ecosystem/Croptype", value: crop } : undefined;
    const all = valuesByYear(text, { province, column: col, key });
    const values = crop ? completeYears(all, opts.today) : all;
    if (values.size === 0) throw new Error(`${name}: no figures for ${province}`);
    return values;
  };
  const gdp = read("GDP", csv.gdp, /^At Current Prices (\d{4})$/);
  const growth = read("GDP growth", csv.growth, /^At Constant 2018 Prices \d{4}-(\d{4})$/);
  const perPerson = read("GDP per person", csv.perPerson, /^At Current Prices (\d{4})$/);
  const poverty = read("poverty", csv.poverty, /^Poverty Incidence among Population \(%\) (\d{4})$/);
  const palay = read("palay harvest", csv.crops, /^(\d{4}) Annual$/, "Palay");
  const corn = read("corn harvest", csv.crops, /^(\d{4}) Annual$/, "Corn");

  const gdp2024 = gdp.get(2024);
  const perPerson2024 = perPerson.get(2024);
  if (gdp2024 === undefined || perPerson2024 === undefined) throw new Error("GDP unit check: no 2024 figure for GDP or GDP per person");
  checkGdpUnit(gdp2024, perPerson2024, opts.population2024);

  const latestYear = Math.max(...gdp.keys());
  const sectors = sectorValues(csv.sectors, province, latestYear);
  checkSectors(sectors, gdp.get(latestYear)!);

  const figures: Figure[] = [];
  const add = (indicator: string, values: Map<number, number>, source: string, convert = (v: number) => v) => {
    for (const [year, v] of [...values].sort((a, b) => a[0] - b[0])) figures.push({ indicator, year, value: convert(v), source });
  };
  const million = (thousand: number) => Math.round(thousand / 1000);
  add("gdp_current_php", gdp, SRC_PPA, million);
  add("gdp_growth_pct", growth, SRC_PPA);
  add("gdp_per_person_php", perPerson, SRC_PPA, Math.round);
  for (const s of sectors) add(sectorIndicatorId(s.sector), new Map([[latestYear, s.value]]), SRC_PPA, million);
  add("poverty_incidence_pct", poverty, SRC_POVERTY);
  add("palay_production_t", palay, SRC_CROPS);
  add("corn_production_t", corn, SRC_CROPS);

  return { figures, sectors, latestYear, gdpThousand: gdp.get(latestYear)!, impliedPopulation2024: Math.round((gdp2024 * 1000) / perPerson2024) };
}
