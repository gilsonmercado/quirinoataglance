// Fills data/ from PSA OpenSTAT (PXWeb API, no key). Re-runnable: it replaces only its own rows.
// Values come from the csv format only; json-stat2 is used for the PSGC code index and nothing else.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import {
  parseTable, findOnce, childrenOf, checkTownSum, codeIndex, mergeRows, toCsv, POP, HH, type Row,
} from "./openstat-parse";

const BASE = "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A";
const LICENCE = "No licence stated by PSA; attributed to PSA";
const PROVINCE = "Quirino";
const DELAY_MS = 1500;

const T2024 = "PO_2024/0021A6DTPH1.px";
const T2020 = "PO_2020/0011A6DPHH0.px";
const T2015 = "PO_2015/0081A6DTPG0.px";

const SRC_2024 = "psa-openstat-popcen-2024";
const SRC_2020 = "psa-openstat-census-2020";
const SRC_2015 = "psa-openstat-census-2000-2015";

const sources: Row[] = [
  {
    id: SRC_2024,
    name: "PSA OpenSTAT, 2024 Census of Population (POPCEN), as of 1 July 2024: Total Population, Household Population, and Number of Households by Province, City, Municipality, and Barangay: Cagayan Valley. Barangay and municipality counts are tallied from the rows this table lists under Quirino",
    url: `${BASE}/${T2024}`,
    licence: LICENCE,
  },
  {
    id: SRC_2020,
    name: "PSA OpenSTAT, 2020 Census of Population and Housing, as of 1 May 2020: Total Population, Household Population, and Number of Households by Region and Province/Highly Urbanized City: Philippines, 2020",
    url: `${BASE}/${T2020}`,
    licence: LICENCE,
  },
  {
    id: SRC_2015,
    name: "PSA OpenSTAT, Censuses of Population (1 May 2000, 1 May 2010, 1 May 2015): Total population by geographic location (based on 2000, 2010 and 2015 Censuses)",
    url: `${BASE}/${T2015}`,
    licence: LICENCE,
  },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let first = true;
async function post(table: string, format: "csv" | "json-stat2"): Promise<string> {
  if (!first) await sleep(DELAY_MS);
  first = false;
  const res = await fetch(`${BASE}/${table}`, {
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

const readCsv = (file: string): Row[] =>
  parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });

async function main() {
  const places = readCsv("places.csv");
  const provincePlace = places.find((p) => p.type === "province");
  if (!provincePlace) throw new Error("places.csv has no province");
  const towns = places.filter((p) => p.type === "municipality");
  const placeByName = new Map(places.map((p) => [p.name, p]));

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

  // PSGC codes from the metadata, never from values
  const codes = codeIndex(JSON.parse(await post(T2024, "json-stat2")), labels24);
  const psgc = new Map<string, string>();
  psgc.set(provincePlace.id, codes[pIdx]);
  for (const t of kids.towns) {
    const i = rows24.indexOf(t);
    psgc.set(placeByName.get(t.name)!.id, codes[i]);
  }
  for (const [id, c] of psgc) if (!/^\d{10}$/.test(c)) throw new Error(`PSGC for ${id} is not 10 digits: ${c}`);

  // 2020 table
  const rows20 = parseTable(await post(T2020, "csv"));
  const prov20 = rows20[findOnce(rows20, PROVINCE, 4)];

  // 2000-2015 table
  const rows15 = parseTable(await post(T2015, "csv"));
  const prov15 = rows15[findOnce(rows15, PROVINCE, 4)];

  const obs: Row[] = [];
  const add = (place: string, indicator: string, year: number, value: number, source: string) =>
    obs.push({ place, indicator, year: String(year), value: String(value), source, licence: LICENCE });

  const pid = provincePlace.id;
  for (const y of [2000, 2010, 2015]) add(pid, "population", y, prov15.values[String(y)], SRC_2015);
  add(pid, "population", 2020, prov20.values[POP], SRC_2020);
  add(pid, "households", 2020, prov20.values[HH], SRC_2020);
  add(pid, "population", 2024, prov24.values[POP], SRC_2024);
  add(pid, "households", 2024, prov24.values[HH], SRC_2024);
  add(pid, "barangay_count", 2024, kids.barangays.length, SRC_2024);
  add(pid, "municipality_count", 2024, kids.towns.length, SRC_2024);
  for (const t of kids.towns) {
    const id = placeByName.get(t.name)!.id;
    add(id, "population", 2024, t.values[POP], SRC_2024);
    add(id, "households", 2024, t.values[HH], SRC_2024);
  }

  const own = new Set(sources.map((s) => s.id));

  const obsCols = ["place", "indicator", "year", "value", "source", "licence"];
  writeFileSync("data/observations.csv", toCsv(obsCols, mergeRows(readCsv("observations.csv"), obs, own)));

  const srcCols = ["id", "name", "url", "licence"];
  const existingSources = readCsv("sources.csv");
  const mergedSources = [...existingSources.filter((s) => !own.has(s.id)), ...sources];
  writeFileSync("data/sources.csv", toCsv(srcCols, mergedSources));

  const placeCols = ["id", "name", "type", "psgc"];
  writeFileSync("data/places.csv", toCsv(placeCols, places.map((p) => ({ ...p, psgc: psgc.get(p.id) ?? p.psgc }))));

  console.log(`Wrote ${obs.length} observations, ${sources.length} sources, ${psgc.size} PSGC codes.`);
  console.log(`Barangays listed under ${PROVINCE}: ${kids.barangays.length}; municipalities: ${kids.towns.length}`);
}

main().catch((e) => {
  console.error(`import-openstat FAILED: ${(e as Error).message}`);
  process.exit(1);
});
