// Parsers and checks for the economy, poverty and harvest tables. No network, no files.
import { parse } from "csv-parse/sync";
import { slugify } from "../src/lib/barangays";

export const SRC_PPA = "psa-openstat-ppa-2025";
export const SRC_POVERTY = "psa-openstat-poverty-2023";
export const SRC_CROPS = "psa-openstat-crops";

export const ECONOMY_SOURCES = [
  {
    id: SRC_PPA,
    name: "PSA OpenSTAT, Provincial Product Accounts: pesos are in the money of that year, and growth is after removing price increases. This site changed thousands of pesos to millions and rounded money figures to whole numbers",
  },
  {
    id: SRC_POVERTY,
    name: "PSA OpenSTAT, poverty statistics by province. They give the share of people below the poverty line, the poverty line for each person, and the margin of error, as published",
  },
  {
    id: SRC_CROPS,
    name: "PSA OpenSTAT, harvests of rice (palay) and corn, and of other crops, in metric tons, as published. This site does not include the current year, because its data is not complete",
  },
];

const records = (csv: string): string[][] => parse(csv, { bom: true, skip_empty_lines: true });

// "....Quirino a/, b/, c/" is Quirino: leading dots show depth, trailing marks point to footnotes.
const placeName = (label: string) => label.replace(/^\.+/, "").replace(/(\s+(r\d+|[a-z0-9]+\/),?)+$/, "").trim();

// PSA writes ".." where there is no figure and "/s" where it is suppressed. Anything else that is not a
// plain number (such as a mark added to one) stops the import, so a year cannot vanish unnoticed.
const BLANKS = ["", "..", "/s"];
export function numberOrBlank(text: string, table: string, where: string): number | null {
  const t = text.trim();
  if (BLANKS.includes(t)) return null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`${table} table, ${where}: "${t}" is not a number or a known blank`);
  return Number(t);
}

function column(header: string[], name: string): number {
  const i = header.indexOf(name);
  if (i < 0) throw new Error(`table: expected a column "${name}", found ${header.slice(0, 4).join(", ")}, ...`);
  return i;
}

// One province row of a table with a column per year; `column` captures the year from a column header.
// `table` is the name used in the message about a cell that cannot be read.
export function valuesByYear(
  csv: string,
  opts: { province: string; column: RegExp; key?: { header: string; value: string }; table?: string },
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
    const v = numberOrBlank(hits[0][j], opts.table ?? "yearly", `${what}, column "${header[j]}"`);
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
    const value = numberOrBlank(r[iYear], "industry", `"${sector}", column "${header[iYear]}"`);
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
export function pxValue(px: string, key: string, table: string): string {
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
    const all = valuesByYear(text, { province, column: col, key, table: name });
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

// ---- Poverty detail, farm products, animals and fish (added for the Economy tab) ----

export const SRC_ANIMALS_FISH = "psa-openstat-animals-fish";

// The crop figures use the existing SRC_CROPS source row, so the Sources page gets one new row only.
export const FARM_SOURCES = [
  {
    id: SRC_ANIMALS_FISH,
    name: "PSA OpenSTAT, animals counted on 1 January and fish production in metric tons, as published. Fish figures do not include the current year, because its data is not complete. Animal figures are counts on 1 January.",
  },
];

export const POVERTY_DETAIL = {
  line: "poverty_line_php",
  low: "poverty_margin_low_pct",
  high: "poverty_margin_high_pct",
} as const;

// The threshold and the 95% confidence limits of the poverty table, by year. PSA publishes the limits
// as whole numbers. Each limit must sit on its own side of the incidence.
export function povertyDetail(csv: string, province: string): Figure[] {
  const line = valuesByYear(csv, { province, column: /^Annual Per Capita Poverty Threshold \(in PhP\) (\d{4})$/, table: "poverty line" });
  const low = valuesByYear(csv, { province, column: /^95% Confidence Interval \(Lower Limits?\) (\d{4})$/, table: "poverty margin" });
  const high = valuesByYear(csv, { province, column: /^95% Confidence Interval \(Upper Limits?\) (\d{4})$/, table: "poverty margin" });
  const incidence = valuesByYear(csv, { province, column: /^Poverty Incidence among Population \(%\) (\d{4})$/, table: "poverty" });
  const out: Figure[] = [];
  for (const [year, share] of [...incidence].sort((a, b) => a[0] - b[0])) {
    const [l, h, t] = [low.get(year), high.get(year), line.get(year)];
    if (l === undefined || h === undefined || t === undefined) throw new Error(`poverty ${year}: the margin or the poverty line is missing for ${province}`);
    if (!(l < share && share < h)) throw new Error(`poverty ${year}: the margin ${l} to ${h} does not surround the share ${share}`);
    out.push({ indicator: POVERTY_DETAIL.low, year, value: l, source: SRC_POVERTY });
    out.push({ indicator: POVERTY_DETAIL.high, year, value: h, source: SRC_POVERTY });
    out.push({ indicator: POVERTY_DETAIL.line, year, value: t, source: SRC_POVERTY });
  }
  return out;
}

const FARM_MAX = 8;
// Parts or by-products of a crop that has its own row in the same table.
const BY_PRODUCT = /\b(blossom|leaves|tops|hay|pith|sap|flower|flowers|stalk|runner|pods)\b/i;

// "Gabi [Taro]" and "Cassava, fresh tubers" and "Coconut (w/ husk)" get the ids farm_gabi_t, farm_cassava_t, farm_coconut_t.
export const farmIndicatorId = (prefix: "farm" | "livestock" | "fish", name: string, suffix: "t" | "head") =>
  `${prefix}_${slugify(name.replace(/\[.*?\]|\(.*?\)/g, "").split(",")[0]).replace(/-/g, "_")}_${suffix}`;

function csvRows(csv: string): { header: string[]; body: string[][] } {
  const [header, ...body] = records(csv);
  return { header, body };
}
const isProvinceRow = (label: string, province: string) => placeName(label) === province;

// "Coconut Young" and "Banana Saba" are kinds of "Coconut (w/ husk)" and "Banana", listed after them: the earlier name, without a
// bracket or a part after a comma, starts the name and a space or comma follows.
const baseName = (name: string) => name.replace(/\[.*?\]|\(.*?\)/g, "").split(",")[0].trim();
export const isVarietyOf = (name: string, other: string) => {
  const base = baseName(other);
  return name.startsWith(base) && /^[\s,]/.test(name.slice(base.length));
};

// The newest year (before the year under way) in which the table has any figure for the province, and the
// province's crop figures for it. Rows of a crop that sit one level down (names start with ".."), varieties
// (a name that starts with another crop's name) and by-products are left out.
export function cropVolumes(csv: string, province: string, today: string): { year: number; crops: { name: string; value: number }[] } {
  const { header, body } = csvRows(csv);
  const iCrop = column(header, "Crop");
  const iGeo = column(header, "Geolocation");
  const thisYear = Number(today.slice(0, 4));
  const cols = header.flatMap((h, j) => {
    const m = /^(\d{4}) Annual$/.exec(h);
    return m && Number(m[1]) < thisYear ? [{ year: Number(m[1]), j }] : [];
  });
  const rows = body.filter((r) => isProvinceRow(r[iGeo], province));
  if (rows.length === 0) throw new Error(`crop table: no row for "${province}"`);
  const read = (r: string[], j: number) => numberOrBlank(r[j], "crop", `"${r[iCrop]}", column "${header[j]}"`);
  const year = Math.max(...cols.filter((c) => rows.some((r) => read(r, c.j) !== null)).map((c) => c.year));
  const j = cols.find((c) => c.year === year)!.j;
  const named = rows.filter((r) => !r[iCrop].startsWith("."));
  const names = named.map((r) => r[iCrop]);
  const crops = named.flatMap((r) => {
    const name = r[iCrop];
    const value = read(r, j);
    if (value === null || value <= 0) return [];
    if (BY_PRODUCT.test(name)) return [];
    if (names.slice(0, names.indexOf(name)).some((earlier) => isVarietyOf(name, earlier))) return [];
    return [{ name, value }];
  });
  return { year, crops };
}

// The biggest crops by volume of the newest year, from the three crop tables read together (up to 8).
export function biggestCrops(tables: string[], province: string, today: string, max = FARM_MAX): { year: number; crops: { name: string; value: number }[] } {
  const parts = tables.map((t) => cropVolumes(t, province, today));
  const year = Math.max(...parts.map((p) => p.year));
  const all = parts.filter((p) => p.year === year).flatMap((p) => p.crops);
  const seen = new Set<string>();
  for (const c of all) {
    if (seen.has(c.name)) throw new Error(`crop tables: "${c.name}" is listed in two tables`);
    seen.add(c.name);
  }
  return { year, crops: all.sort((a, b) => b.value - a.value).slice(0, max) };
}

export type AnimalSpec = { indicator: string; animalType?: string };

// Inventory on 1 January of the newest year in which every animal has a figure. `TOTAL` is the count for all
// farm types together. `animalType` picks the rows of a table that holds several animals.
export function inventoryOnJanuary(csv: string, province: string, pick: { animalType?: string }): Map<number, number> {
  const { header, body } = csvRows(csv);
  const iGeo = column(header, "Geolocation");
  const iClass = column(header, "Classification");
  const iType = pick.animalType ? column(header, "Animal Type") : -1;
  const rows = body.filter((r) => isProvinceRow(r[iGeo], province) && r[iClass] === "TOTAL" && (!pick.animalType || r[iType] === pick.animalType));
  if (rows.length !== 1) throw new Error(`inventory table: expected one TOTAL row for "${province}"${pick.animalType ? ` and "${pick.animalType}"` : ""}, found ${rows.length}`);
  const out = new Map<number, number>();
  header.forEach((h, j) => {
    const m = /^(\d{4}) 01 Jan$/.exec(h);
    if (!m) return;
    const v = numberOrBlank(rows[0][j], "inventory", `"${pick.animalType ?? "all"}", column "${h}"`);
    if (v !== null) out.set(Number(m[1]), v);
  });
  return out;
}

export function fishVolumes(csv: string, province: string, today: string): { year: number; aquaculture: number; municipal: number; total: number } {
  const { header, body } = csvRows(csv);
  const iGeo = column(header, "Geolocation");
  const iSub = column(header, "Subsector");
  const thisYear = Number(today.slice(0, 4));
  const rows = body.filter((r) => isProvinceRow(r[iGeo], province));
  const row = (sub: string) => {
    const hits = rows.filter((r) => r[iSub].replace(/^\.+/, "") === sub);
    if (hits.length !== 1) throw new Error(`fisheries table: expected one row "${sub}" for "${province}", found ${hits.length}`);
    return hits[0];
  };
  const [total, aqua, muni] = [row("FISHERIES"), row("Aquaculture"), row("Municipal Fisheries")];
  const years = header.flatMap((h, j) => {
    const m = /^(\d{4}) Annual$/.exec(h);
    return m && Number(m[1]) < thisYear ? [{ year: Number(m[1]), j }] : [];
  });
  const read = (r: string[], j: number) => numberOrBlank(r[j], "fisheries", `"${r[iSub]}", column "${header[j]}"`);
  const year = Math.max(...years.filter((y) => read(total, y.j) !== null).map((y) => y.year));
  const j = years.find((y) => y.year === year)!.j;
  const [t, a, m] = [read(total, j), read(aqua, j), read(muni, j)];
  if (t === null || a === null || m === null) throw new Error(`fisheries table ${year}: a figure is missing`);
  // Commercial fisheries has no figure for the province, so aquaculture and municipal fisheries make up the total.
  if (Math.abs(a + m - t) > 0.05) throw new Error(`fisheries table ${year}: aquaculture ${a} and municipal fisheries ${m} do not add up to ${t}`);
  return { year, aquaculture: a, municipal: m, total: t };
}

export type FarmCsv = { cropTables: string[]; livestock: string; swine: string; chicken: string; duck: string; fish: string };

export const LIVESTOCK_ANIMALS = [
  { id: "livestock_carabao_head", table: "livestock", animalType: "Carabao" },
  { id: "livestock_cattle_head", table: "livestock", animalType: "Cattle" },
  { id: "livestock_goat_head", table: "livestock", animalType: "Goat" },
  { id: "livestock_swine_head", table: "swine" },
  { id: "livestock_chicken_head", table: "chicken", animalType: "CHICKEN" },
  { id: "livestock_duck_head", table: "duck" },
] as const;

export function farmFigures(csv: FarmCsv, opts: { province: string; today: string }) {
  const { province, today } = opts;
  const figures: Figure[] = [];
  const crops = biggestCrops(csv.cropTables, province, today);
  for (const c of crops.crops) figures.push({ indicator: farmIndicatorId("farm", c.name, "t"), year: crops.year, value: c.value, source: SRC_CROPS });

  const inventories = LIVESTOCK_ANIMALS.map((a) => ({ a, v: inventoryOnJanuary(csv[a.table], province, { animalType: "animalType" in a ? a.animalType : undefined }) }));
  const year = Math.max(...[...inventories[0].v.keys()].filter((y) => inventories.every((i) => i.v.has(y))));
  for (const { a, v } of inventories) figures.push({ indicator: a.id, year, value: v.get(year)!, source: SRC_ANIMALS_FISH });

  const fish = fishVolumes(csv.fish, province, today);
  figures.push({ indicator: "fish_aquaculture_t", year: fish.year, value: fish.aquaculture, source: SRC_ANIMALS_FISH });
  figures.push({ indicator: "fish_municipal_t", year: fish.year, value: fish.municipal, source: SRC_ANIMALS_FISH });
  return { figures, cropYear: crops.year, livestockYear: year, fishYear: fish.year };
}

// What each farm table calls itself. The crop and fish tables also give their unit in the px format; the
// inventory tables have no px format, so only the title (from the table's metadata) is checked.
export const FARM_TABLE_META = {
  crops1: { title: /^Non-Food and Industrial Crops: Volume of Production/, units: "metric tons" },
  crops2: { title: /^Fruit Crops: Volume of Production/, units: "metric tons" },
  crops3: { title: /^Vegetables and Root Crops: Volume of Production/, units: "metric tons" },
  fish: { title: /^Fisheries: Volume of Production by Geolocation, Subsector/, units: "metric tons" },
  livestock: { title: /^Livestock: Inventory by Animal Type, Classification, Province/ },
  swine: { title: /^Swine: Inventory by Classification, Province/ },
  chicken: { title: /^Chicken: Inventory by Type, Classification, Province/ },
  duck: { title: /^Duck: Inventory by Classification, Province/ },
} as const;
export type FarmTable = keyof typeof FARM_TABLE_META;

// `px` is the px response (title and unit are read from it) or, where the table has none, the JSON metadata.
export function checkFarmMeta(table: FarmTable, response: string): void {
  const want: { title: RegExp; units?: string } = FARM_TABLE_META[table];
  const isJson = response.trimStart().startsWith("{");
  const title = isJson ? String((JSON.parse(response) as { title?: string }).title ?? "") : pxValue(response, "TITLE", table);
  if (!want.title.test(title)) throw new Error(`${table} table: unexpected title "${title}" (expected to match ${want.title})`);
  if (want.units !== undefined) {
    const units = pxValue(response, "UNITS", table);
    if (units !== want.units) throw new Error(`${table} table: unexpected unit "${units}" (expected "${want.units}")`);
  }
}
