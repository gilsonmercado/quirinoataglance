// Fills data/ from PSA OpenSTAT (PXWeb API, no key). Re-runnable: it replaces only its own rows.
// Values come from the csv format only; json-stat2 is used for the PSGC code index, and px for the
// title and unit of the economy tables, and nothing else.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { todayIso } from "../src/lib/data";
import { slugify } from "../src/lib/barangays";
import {
  parseTable, findOnce, childrenOf, checkTownSum, codeIndex, mergeRows, toCsv, num, checkSameNames, checkSum, mergeSources, ageGroups2024, ageGroups2020, broadAges, AGE_SPEC_2024, AGE_SPEC_2020, writeLastChecked, yearbookPopulation, barangaysByTown, checkBarangays, matchByPsgc, LAND_AREA_YEAR, LAND_AREA_SOURCE_NAME, POP, HH, type Row,
} from "./openstat-parse";
import { VITAL_SOURCES, SRC_BIRTHS, SRC_DEATHS, vitalSeries, vitalLatest, joinYears, seriesDisagreement, checkVitalMeta, type VitalTable } from "./openstat-vital";
import { ECONOMY_SOURCES, FARM_SOURCES, checkTableMeta, checkFarmMeta, economyFigures, farmFigures, povertyDetail, sectorIndicatorId, type EconomyCsv, type FarmTable } from "./openstat-economy";

const BASE = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A";
const LICENCE = "No licence stated by PSA; attributed to PSA";
const PROVINCE = "Quirino";
const DELAY_MS = 1500;
const BARANGAY_COUNT = 132;

const T2024 = "PO_2024/0021A6DTPH1.px";
const T2020 = "PO_2020/0011A6DPHH0.px";
const T2015 = "PO_2015/0081A6DTPG0.px";

const T_LAND = "PO_2024/0221A6DLPD0.px";
const T_GROWTH = "PO_2024/0211A6DAPG0.px";
const T_HHSIZE = "PO_2024/0191A6DTHP8.px";
const T_URBAN = "PO_2024/0241A6DPUP1.px";
const T_AGE24 = "PO_2024/0201A6DPAG0.px";
const T_AGE20 = "PO_2020/0031A6DPAG0.px";
const YEARBOOK_BASE = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/3S/C1";
const T_YEARBOOK = "0011A2BPLD0.px";

// Economy, poverty and harvest tables sit in other folders of the database.
const DB = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB";
const T_ECONOMY = {
  gdp: "2A/PPA/0012A5FPPA0.px",
  growth: "2A/PPA/0032A5FPPA2.px",
  perPerson: "2A/PPA/0092A5FPPA8.px",
  sectors: "2A/PPA/0022A5FPPA1.px",
  poverty: "1F/FY/0031F3DF020.px",
  crops: "2E/CS/0012E4EVCP0.px",
};

// Farm tables: crops (non-food and industrial, fruit, vegetables and root crops), animals on 1 January, and fish.
const T_FARM: Record<FarmTable, string> = {
  crops1: "2E/CS/0072E4EVCP1.px",
  crops2: "2E/CS/0072E4EVCP2.px",
  crops3: "2E/CS/0082E4EVCP3.px",
  livestock: "2E/LP/INV/NEW/0022E4FINL5.px",
  swine: "2E/LP/INV/NEW/0032E4FINS0.px",
  chicken: "2E/LP/INV/NEW/0042E4FINC2.px",
  duck: "2E/LP/INV/NEW/0052E4FIND2.px",
  fish: "2E/FS/0132E4GVFP1.px",
};
// These tables give no px format, so the title comes from the metadata (a GET).
const NO_PX: FarmTable[] = ["livestock", "swine", "chicken", "duck"];

// Registered births and deaths: two series tables (province, to 2023) and two latest-year tables (province and towns).
const VS = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A/VS";
const T_VITAL = {
  birthsSeries: "BI/0221A1ABIR0.px",
  deathsSeries: "DE/0361A1ADEA0.px",
  births: "BI/0011A1ABIB8.px",
  deaths: "DE/0021A1BDED6.px",
} satisfies Record<VitalTable, string>;

// The API address is not a page a person can open. The portal pages return HTTP 403 to curl (checked),
// so no deeper readable page could be verified: link the portal home. Census source names give the table title; the
// economy ones do not (their tables are the paths in T_ECONOMY above, with expected titles in TABLE_META in
// openstat-economy.ts).
const PORTAL = "https://openstat.psa.gov.ph/";

const SRC_2024 = "psa-openstat-popcen-2024";
const SRC_COUNTS = "psa-openstat-counts-2024";
const SRC_LAND = "psa-openstat-land-density-2024";
const SRC_LANDAREA = "psa-openstat-land-area";
const SRC_GROWTH = "psa-openstat-growth-2024";
const SRC_HHSIZE = "psa-openstat-household-size-2024";
const SRC_URBAN = "psa-openstat-urban-2024";
const SRC_AGE24 = "psa-openstat-age-2024";
const SRC_AGE20 = "psa-openstat-age-2020";
const SRC_2020 = "psa-openstat-census-2020";
const SRC_2015 = "psa-openstat-census-2000-2015";
const SRC_TOWN20 = "psa-openstat-town-pop-2020";
const SRC_YB2007 = "psa-openstat-yearbook-2007";

const sources: Row[] = [
  {
    id: SRC_2024,
    name: "PSA OpenSTAT, 2024 Census of Population (POPCEN), as of 1 July 2024: Total Population, Household Population, and Number of Households by Province, City, Municipality, and Barangay: Cagayan Valley.",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_COUNTS,
    name: "PSA OpenSTAT, 2024 Census of Population (POPCEN), table Total Population, Household Population, and Number of Households by Province, City, Municipality, and Barangay: Cagayan Valley. The number of barangays and municipalities is counted by this site from the rows the table lists under Quirino; PSA does not publish it as a figure in this table",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_2020,
    name: "PSA OpenSTAT, 2020 Census of Population and Housing, as of 1 May 2020: Total Population, Household Population, and Number of Households by Region and Province/Highly Urbanized City: Philippines, 2020",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_TOWN20,
    name: 'PSA OpenSTAT, Population, Land Area, Population Density, and Percent Change in Population Density by Region, Province/Highly Urbanized City, and City/Municipality: 2015, 2020, and 2024, column "2020 Population" (as of 1 May 2020), rows of the six municipalities of Quirino',
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_2015,
    name: "PSA OpenSTAT, Censuses of Population (1 May 2000, 1 May 2010, 1 May 2015): Total population by geographic location (based on 2000, 2010 and 2015 Censuses)",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_LAND,
    name: "PSA OpenSTAT, Population, Land Area, Population Density, and Percent Change in Population Density by Region, Province/Highly Urbanized City, and City/Municipality: 2015, 2020, and 2024. Population density as published for each census year (land area has its own source row)",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_LANDAREA,
    name: LAND_AREA_SOURCE_NAME,
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_GROWTH,
    name: "PSA OpenSTAT, Population and Annual Population Growth Rate of the Philippines and its Regions, Provinces, and Highly Urbanized Cities Based on the 2010, 2015, 2020 and 2024 Population Census. Average annual growth rate for the period ending in the year shown: 2010-2015 (year 2015), 2015-2020 (year 2020), 2020-2024 (year 2024); provinces only",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_HHSIZE,
    name: "PSA OpenSTAT, Total Population, Household Population, Number of Households and Average Household Size by Region, Province, and Highly Urbanized City: Philippines, 2024 (as of 1 July 2024)",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_URBAN,
    name: "PSA OpenSTAT, Total Population, Urban Population, and Percent Urban by Region, Province, Highly Urbanized City, and City/Municipality: Philippines, 2024. Percent urban as published (urban population as a percent of total population)",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_AGE24,
    name: "PSA OpenSTAT, Household Population by Age Group, Sex, Region, Province, and Highly Urbanized City: Philippines, 2024. Household population (not total population) of the province, both sexes, summed by this site from the published five-year age groups into under 15, 15 to 64 and 65 and over. The counts of men and women in each five-year group are as published",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_AGE20,
    name: "PSA OpenSTAT, Population by Age Group, Sex, Region, and Province/Highly Urbanized City: Philippines, 2020. Household population (not total population) of the province, both sexes, summed by this site from the published five-year age groups into under 15, 15 to 64 and 65 and over",
    url: PORTAL,
    licence: LICENCE,
  },
  {
    id: SRC_YB2007,
    name: "PSA OpenSTAT, Philippine Statistical Yearbook, Table 1.1, Population, Land Area, Density by Region and Province, census years 2000 to 2024. Only the 2007 Census of Population figure for the province is taken from this table (population as of 1 August 2007); the other years come from their own census tables",
    url: PORTAL,
    licence: LICENCE,
  },
  ...ECONOMY_SOURCES.map((s) => ({ ...s, url: PORTAL, licence: LICENCE })),
  ...FARM_SOURCES.map((s) => ({ ...s, url: PORTAL, licence: LICENCE })),
  ...VITAL_SOURCES.map((s) => ({ ...s, url: PORTAL, licence: LICENCE })),
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let first = true;
async function post(table: string, format: "csv" | "json-stat2" | "px", base = BASE): Promise<string> {
  if (!first) await sleep(DELAY_MS);
  first = false;
  const res = await fetch(`${base}/${table}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: [], response: { format } }),
  });
  if (!res.ok) throw new Error(`${table} (${format}): HTTP ${res.status}`);
  // PXWeb csv is served as Windows-1252 (a lone 0xF1 for "ñ"): try UTF-8 strictly, else windows-1252.
  const bytes = new Uint8Array(await res.arrayBuffer());
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  return text.replace(/^﻿/, "");
}

async function getJson(table: string, base: string): Promise<string> {
  await sleep(DELAY_MS);
  const res = await fetch(`${base}/${table}`);
  if (!res.ok) throw new Error(`${table} (metadata): HTTP ${res.status}`);
  return await res.text();
}

const readCsv = (file: string): Row[] =>
  parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });

async function main() {
  const places = readCsv("places.csv");
  const provincePlace = places.find((p) => p.type === "province");
  if (!provincePlace) throw new Error("places.csv has no province");
  const towns = places.filter((p) => p.type === "municipality");
  // Towns only: a barangay may share its name with a town or with the province.
  const placeByName = new Map(towns.map((p) => [p.name, p]));

  // 2024 table
  const csv24 = await post(T2024, "csv");
  const rows24 = parseTable(csv24);
  const labels24 = rows24.map((r) => r.label);
  const pIdx = findOnce(rows24, PROVINCE, 4);
  const prov24 = rows24[pIdx];
  const kids = childrenOf(rows24, pIdx);
  checkTownSum(prov24, kids.towns);
  console.log(`2024 population: towns sum ${kids.towns.reduce((s, t) => s + t.values[POP], 0)}, province ${prov24.values[POP]}`);
  console.log(`2024 households: towns sum ${kids.towns.reduce((s, t) => s + t.values[HH], 0)}, province ${prov24.values[HH]}`);
  if (kids.towns.length !== 6) throw new Error(`municipality count must be 6, found ${kids.towns.length}`);
  const listed = kids.towns.map((t) => t.name).sort().join(", ");
  const known = towns.map((t) => t.name).sort().join(", ");
  if (listed !== known) throw new Error(`towns in table (${listed}) differ from places.csv (${known})`);

  const groups = barangaysByTown(rows24, pIdx);
  checkBarangays(groups, BARANGAY_COUNT);
  for (const g of groups) {
    console.log(`${g.town.name}: ${g.barangays.length} barangays, population ${g.barangays.reduce((s, b) => s + b.values[POP], 0)} (town ${g.town.values[POP]}), households ${g.barangays.reduce((s, b) => s + b.values[HH], 0)} (town ${g.town.values[HH]})`);
  }

  // PSGC codes from the metadata, never from values
  const codes = codeIndex(JSON.parse(await post(T2024, "json-stat2")), labels24);
  const psgc = new Map<string, string>();
  psgc.set(provincePlace.id, codes[pIdx]);
  for (const t of kids.towns) {
    const i = rows24.indexOf(t);
    psgc.set(placeByName.get(t.name)!.id, codes[i]);
  }
  const barangays = groups.flatMap((g) => {
    const parent = placeByName.get(g.town.name)!.id;
    return g.barangays.map((row) => {
      const id = `${parent}-${slugify(row.name)}`;
      const code = codes[rows24.indexOf(row)];
      psgc.set(id, code);
      return { row, place: { id, name: row.name, type: "barangay", psgc: code, parent } as Row };
    });
  });
  for (const [id, c] of psgc) if (!/^\d{10}$/.test(c)) throw new Error(`PSGC for ${id} is not 10 digits: ${c}`);
  // A barangay code starts with its town's first 7 digits.
  for (const { place } of barangays) {
    const town = psgc.get(place.parent)!;
    if (place.psgc.slice(0, 7) !== town.slice(0, 7)) throw new Error(`PSGC for ${place.id} (${place.psgc}) is not inside its town's code (${town})`);
  }

  // 2020 table
  const rows20 = parseTable(await post(T2020, "csv"));
  const prov20 = rows20[findOnce(rows20, PROVINCE, 4)];

  // 2000-2015 table
  const rows15 = parseTable(await post(T2015, "csv"));
  const prov15 = rows15[findOnce(rows15, PROVINCE, 4)];

  // 2007 census (yearbook table): the other census years in that table must match what we already have.
  const pop2007 = yearbookPopulation(await post(T_YEARBOOK, "csv", YEARBOOK_BASE), PROVINCE, {
    2000: prov15.values["2000"], 2010: prov15.values["2010"], 2015: prov15.values["2015"], 2020: prov20.values[POP], 2024: prov24.values[POP],
  });
  console.log(`2007 population (yearbook): ${pop2007}`);

  // Wave 2: land area, density, growth, household size, urban share. All as published.
  const same = (what: string, a: number, b: number) => {
    if (a !== b) throw new Error(`${what}: ${a} differs from the figure already imported (${b})`);
  };
  const townNames = towns.map((t) => t.name);
  const sub = (rows: ReturnType<typeof parseTable>, table: string) => {
    const i = findOnce(rows, PROVINCE, 4);
    const k = childrenOf(rows, i);
    if (k.towns.length !== 6) throw new Error(`${table}: municipality count must be 6, found ${k.towns.length}`);
    checkSameNames(table, k.towns, townNames);
    return { prov: rows[i], towns: k.towns };
  };

  const landRows = parseTable(await post(T_LAND, "csv"), { decimals: true });
  const land = sub(landRows, "land area table");
  // Match the towns to ours by PSGC code (names repeat across provinces). This table's code list is in a
  // different order from its csv rows, so the towns' codes are read from the metadata: the entries after our
  // province's code (known from places.csv) that sit two levels below it.
  const landMeta = (await (async () => JSON.parse(await post(T_LAND, "json-stat2")))()).dimension["Geographic Location"].category;
  const landKeys: string[] = Array.isArray(landMeta.index) ? landMeta.index : Object.keys(landMeta.index);
  const at = landKeys.indexOf(provincePlace.psgc);
  if (at < 0) throw new Error("land table has no entry for the province's PSGC code");
  const dotsOf = (c: string) => /^(\.*)/.exec(landMeta.label[c])![1].length;
  const coded: { code: string; name: string; row: (typeof land.towns)[number] }[] = [];
  for (let i = at + 1; i < landKeys.length && dotsOf(landKeys[i]) > dotsOf(landKeys[at]); i++) {
    const name = landMeta.label[landKeys[i]].replace(/^\.+/, "").trim();
    const row = land.towns.find((t) => t.name === name);
    if (dotsOf(landKeys[i]) === dotsOf(landKeys[at]) + 2 && row) coded.push({ code: landKeys[i], name, row });
  }
  const town20 = matchByPsgc(coded, towns);
  if (town20.unmatched.length || town20.matched.length !== 6) throw new Error(`2020 towns not matched by PSGC code: ${town20.unmatched.map((u) => u.name).join(", ")}`);
  checkSum("2020 Population", land.prov, land.towns);
  same("land table 2015 population", num(land.prov, "2015 Population"), prov15.values["2015"]);
  same("land table 2020 population", num(land.prov, "2020 Population"), prov20.values[POP]);
  same("land table 2024 population", num(land.prov, "2024 Population"), prov24.values[POP]);
  for (const t of land.towns) same(`land table 2024 population of ${t.name}`, num(t, "2024 Population"), kids.towns.find((k) => k.name === t.name)!.values[POP]);
  const LAND_COL = "***Land Area (square kilometers)  a1/ a2/";
  checkSum(LAND_COL, land.prov, land.towns);
  const densCol = (y: number) => `${y} Population Density (persons per square kilometer)`;

  const growth = sub(parseTable(await post(T_GROWTH, "csv"), { decimals: true }), "growth table").prov;
  same("growth table 2020 population", num(growth, "Total Population (01 May 2020)"), prov20.values[POP]);
  same("growth table 2024 population", num(growth, "Total Population (01 July 2024)"), prov24.values[POP]);

  const hh = parseTable(await post(T_HHSIZE, "csv"), { decimals: true });
  const hhProv = hh[findOnce(hh, PROVINCE, 4)];
  same("household size table population", num(hhProv, POP), prov24.values[POP]);
  same("household size table households", num(hhProv, HH), prov24.values[HH]);

  const urban = sub(parseTable(await post(T_URBAN, "csv"), { decimals: true }), "urban table");
  same("urban table population", num(urban.prov, POP), prov24.values[POP]);
  for (const t of urban.towns) same(`urban table population of ${t.name}`, num(t, POP), kids.towns.find((k) => k.name === t.name)!.values[POP]);

  // Age structure: head counts summed from the published five-year groups, checked against the table's own
  // total and against the household population of the census tables read above.
  const age24 = broadAges(ageGroups2024(await post(T_AGE24, "csv"), PROVINCE), AGE_SPEC_2024);
  same("age table 2024 household population", age24.total, prov24.values["Household Population"]);
  const age20 = broadAges(ageGroups2020(await post(T_AGE20, "csv"), PROVINCE, "Household Population"), AGE_SPEC_2020);
  same("age table 2020 household population", age20.total, prov20.values["Household Population"]);
  console.log(`age 2020: ${JSON.stringify(age20)}\nage 2024: ${JSON.stringify(age24)}`);

  const obs: Row[] = [];
  const add = (place: string, indicator: string, year: number, value: number, source: string) =>
    obs.push({ place, indicator, year: String(year), value: String(value), source, licence: LICENCE });

  const pid = provincePlace.id;
  for (const y of [2000, 2010, 2015]) add(pid, "population", y, prov15.values[String(y)], SRC_2015);
  add(pid, "population", 2007, pop2007, SRC_YB2007);
  add(pid, "population", 2020, prov20.values[POP], SRC_2020);
  add(pid, "households", 2020, prov20.values[HH], SRC_2020);
  add(pid, "population", 2024, prov24.values[POP], SRC_2024);
  add(pid, "households", 2024, prov24.values[HH], SRC_2024);
  add(pid, "barangay_count", 2024, kids.barangays.length, SRC_COUNTS);
  add(pid, "municipality_count", 2024, kids.towns.length, SRC_COUNTS);
  add(pid, "land_area_km2", LAND_AREA_YEAR, num(land.prov, LAND_COL), SRC_LANDAREA);
  for (const y of [2015, 2020, 2024]) add(pid, "density_per_km2", y, num(land.prov, densCol(y)), SRC_LAND);
  add(pid, "population_growth_pa", 2015, num(growth, "Population Growth (2010 - 2015)"), SRC_GROWTH);
  add(pid, "population_growth_pa", 2020, num(growth, "Population Growth (2015 - 2020)"), SRC_GROWTH);
  add(pid, "population_growth_pa", 2024, num(growth, "Population Growth (2020 - 2024)"), SRC_GROWTH);
  add(pid, "persons_per_household", 2024, num(hhProv, "Average Household Size"), SRC_HHSIZE);
  add(pid, "urban_population_pct", 2024, num(urban.prov, "Percent Urban"), SRC_URBAN);
  for (const [y, a, src] of [[2020, age20, SRC_AGE20], [2024, age24, SRC_AGE24]] as const) {
    add(pid, "age_under15_count", y, a.under15, src);
    add(pid, "age_15_64_count", y, a.age15_64, src);
    add(pid, "age_65plus_count", y, a.age65plus, src);
  }
  for (const { id, item } of town20.matched) add(id, "population", 2020, num(item.row, "2020 Population"), SRC_TOWN20);
  for (const t of kids.towns) {
    const id = placeByName.get(t.name)!.id;
    add(id, "population", 2024, t.values[POP], SRC_2024);
    add(id, "households", 2024, t.values[HH], SRC_2024);
    const lt = land.towns.find((x) => x.name === t.name)!;
    add(id, "land_area_km2", LAND_AREA_YEAR, num(lt, LAND_COL), SRC_LANDAREA);
    for (const y of [2015, 2020, 2024]) add(id, "density_per_km2", y, num(lt, densCol(y)), SRC_LAND);
    add(id, "urban_population_pct", 2024, num(urban.towns.find((x) => x.name === t.name)!, "Percent Urban"), SRC_URBAN);
  }

  for (const { row, place } of barangays) {
    add(place.id, "population", 2024, row.values[POP], SRC_2024);
    add(place.id, "households", 2024, row.values[HH], SRC_2024);
  }

  const economyCsv = {} as EconomyCsv;
  for (const [key, table] of Object.entries(T_ECONOMY) as [keyof EconomyCsv, string][]) {
    checkTableMeta(key, await post(table, "px", DB));
    economyCsv[key] = await post(table, "csv", DB);
  }
  console.log("economy tables: titles and units as expected");
  const economy = economyFigures(economyCsv, { province: PROVINCE, population2024: prov24.values[POP], today: todayIso() });
  // Every industry needs its indicator row, or its figure would never be shown.
  const indicators = readCsv("indicators.csv");
  for (const { sector } of economy.sectors) {
    const id = sectorIndicatorId(sector);
    if (!indicators.some((i) => i.id === id && i.label === sector)) throw new Error(`data/indicators.csv has no "${id}" labelled "${sector}"`);
  }
  for (const f of economy.figures) add(pid, f.indicator, f.year, f.value, f.source);
  for (const f of povertyDetail(economyCsv.poverty, PROVINCE)) add(pid, f.indicator, f.year, f.value, f.source);

  // Farm products, animals and fish. Every id must have its indicator row, or its figure would never be shown.
  const farmText = {} as Record<FarmTable, string>;
  for (const [key, table] of Object.entries(T_FARM) as [FarmTable, string][]) {
    checkFarmMeta(key, NO_PX.includes(key) ? await getJson(table, DB) : await post(table, "px", DB));
    farmText[key] = await post(table, "csv", DB);
  }
  console.log("farm tables: titles and units as expected");
  const farm = farmFigures(
    { cropTables: [farmText.crops1, farmText.crops2, farmText.crops3], livestock: farmText.livestock, swine: farmText.swine, chicken: farmText.chicken, duck: farmText.duck, fish: farmText.fish },
    { province: PROVINCE, today: todayIso() },
  );
  for (const f of farm.figures) {
    if (!indicators.some((i) => i.id === f.indicator)) throw new Error(`data/indicators.csv has no "${f.indicator}"`);
    add(pid, f.indicator, f.year, f.value, f.source);
  }
  console.log(`farm figures: crops ${farm.cropYear}, animals on 1 January ${farm.livestockYear}, fish ${farm.fishYear}: ${farm.figures.map((f) => `${f.indicator} ${f.value}`).join(", ")}`);
  const sectorSum = economy.sectors.reduce((s, x) => s + x.value, 0);
  console.log(`GDP unit check 2024: GDP / per person = ${economy.impliedPopulation2024} people, census ${prov24.values[POP]}`);
  console.log(`${economy.latestYear} industries: ${economy.sectors.length} sectors sum ${sectorSum.toFixed(2)}, GDP ${economy.gdpThousand.toFixed(2)} (thousand pesos)`);

  // Births and deaths, by usual residence. A year of 2013 onward without a gap; the year still under way is left out.
  const vitalMeta = {} as Record<VitalTable, number | undefined>;
  const vitalCsv = {} as Record<VitalTable, string>;
  for (const key of Object.keys(T_VITAL) as VitalTable[]) {
    vitalMeta[key] = checkVitalMeta(key, await post(T_VITAL[key], "px", VS));
    vitalCsv[key] = await post(T_VITAL[key], "csv", VS);
  }
  const vitalYear = vitalMeta.births!;
  if (vitalMeta.deaths !== vitalYear) throw new Error(`births table is for ${vitalYear} but deaths table is for ${vitalMeta.deaths}`);
  const thisYear = Number(todayIso().slice(0, 4));
  const births = vitalLatest(vitalCsv.births, { births: "Usual Residence Both Sexes" });
  const deaths = vitalLatest(vitalCsv.deaths, {
    deaths: "Total Deaths Place of Usual Residence",
    infant: "Infant Deaths Place of Usual Residence",
    maternal: "Maternal Deaths Place of Usual Residence",
  });
  const joined = [
    ["births_registered", SRC_BIRTHS, vitalSeries(vitalCsv.birthsSeries, "births series"), births.province.births],
    ["deaths_registered", SRC_DEATHS, vitalSeries(vitalCsv.deathsSeries, "deaths series"), deaths.province.deaths],
  ] as const;
  for (const [indicator, source, series, latest] of joined) {
    const warning = seriesDisagreement(indicator, series, { year: vitalYear, value: latest });
    if (warning) console.warn(warning);
    const years = joinYears(series, { year: vitalYear, value: latest }, todayIso());
    for (const [y, v] of years) add(pid, indicator, y, v, source);
    console.log(`${indicator}: ${[...years].map(([y, v]) => `${y} ${v}`).join(", ")}`);
  }
  if (vitalYear < thisYear) {
    add(pid, "infant_deaths_registered", vitalYear, deaths.province.infant, SRC_DEATHS);
    add(pid, "maternal_deaths_registered", vitalYear, deaths.province.maternal, SRC_DEATHS);
    for (const t of births.towns) add(placeByName.get(t.name)!.id, "births_registered", vitalYear, t.values.births, SRC_BIRTHS);
    for (const t of deaths.towns) {
      const id = placeByName.get(t.name)!.id;
      add(id, "deaths_registered", vitalYear, t.values.deaths, SRC_DEATHS);
      add(id, "infant_deaths_registered", vitalYear, t.values.infant, SRC_DEATHS);
      add(id, "maternal_deaths_registered", vitalYear, t.values.maternal, SRC_DEATHS);
    }
  }
  console.log(`births and deaths ${vitalYear}: towns add up to the province (births ${births.province.births}, deaths ${deaths.province.deaths})`);

  const own = new Set(sources.map((s) => s.id));

  const obsCols = ["place", "indicator", "year", "value", "source", "licence"];
  writeFileSync("data/observations.csv", toCsv(obsCols, mergeRows(readCsv("observations.csv"), obs, own)));

  const srcCols = ["id", "name", "url", "licence", "short_name"];
  writeFileSync("data/sources.csv", toCsv(srcCols, mergeSources(readCsv("sources.csv"), sources, own)));

  // Barangay rows come wholly from the table, so a second run replaces them.
  const placeCols = ["id", "name", "type", "psgc", "parent"];
  const allPlaces = [
    ...places.filter((p) => p.type !== "barangay").map((p) => ({ ...p, psgc: psgc.get(p.id) ?? p.psgc })),
    ...barangays.map((b) => b.place),
  ];
  writeFileSync("data/places.csv", toCsv(placeCols, allPlaces));

  writeLastChecked("data", todayIso());

  console.log(`Wrote ${obs.length} observations, ${sources.length} sources, ${psgc.size} PSGC codes.`);
  console.log(`Barangays listed under ${PROVINCE}: ${kids.barangays.length}; municipalities: ${kids.towns.length}`);
}

main().catch((e) => {
  console.error(`import-openstat FAILED: ${(e as Error).message}`); if (process.env.TRACE) console.error((e as Error).stack);
  process.exit(1);
});
