// Fills the climate figures from NASA POWER (no key). Re-runnable: it replaces only its own rows.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { loadData, provinceOf } from "../src/lib/data";
import { mergeRows, mergeSources, toCsv, type Row } from "./openstat-parse";
import { SRC_CLIMATE, parseClimatology, checkAnnualAgrees, climateRows, rainIndicatorId, tempIndicatorId } from "./climate";

const API = "https://power.larc.nasa.gov/api/temporal/climatology/point";
const SITE = "https://power.larc.nasa.gov/";
const LICENCE = "No licence stated by NASA; attributed to NASA POWER";
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const readCsv = (file: string): Row[] =>
  parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Centre of the bounding box of all six municipal polygons, to 3 decimals.
function climatePoint(): { lon: number; lat: number } {
  const g = JSON.parse(readFileSync("public/geo/quirino-municipalities.geojson", "utf8"));
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (c: any): void => {
    if (typeof c[0] === "number") {
      box[0] = Math.min(box[0], c[0]); box[1] = Math.min(box[1], c[1]);
      box[2] = Math.max(box[2], c[0]); box[3] = Math.max(box[3], c[1]);
    } else c.forEach(walk);
  };
  g.features.forEach((f: any) => walk(f.geometry.coordinates));
  return { lon: Number(((box[0] + box[2]) / 2).toFixed(3)), lat: Number(((box[1] + box[3]) / 2).toFixed(3)) };
}

async function fetchJson(url: string): Promise<unknown> {
  let last = "";
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (res.ok) return await res.json();
      last = `HTTP ${res.status}`;
    } catch (e) {
      last = (e as Error).message;
    }
    console.log(`NASA POWER attempt ${attempt} failed (${last})`);
    await sleep(attempt * 3000);
  }
  throw new Error(`NASA POWER did not answer after 5 tries (${last})`);
}

async function main() {
  const { lon, lat } = climatePoint();
  const json = await fetchJson(`${API}?parameters=PRECTOTCORR,T2M&community=AG&longitude=${lon}&latitude=${lat}&format=JSON`);
  const parsed = parseClimatology(json);
  checkAnnualAgrees(parsed);

  const province = provinceOf(loadData());
  const rows = climateRows(parsed, province.id, SRC_CLIMATE, LICENCE);
  const { from, to } = parsed.period;
  const source: Row = {
    id: SRC_CLIMATE,
    name: `NASA POWER, modelled monthly rainfall and temperature for a point near ${lat} N, ${lon} E (MERRA-2 satellite-model estimate, ${from}–${to}); not a weather-station reading`,
    url: SITE,
    licence: LICENCE,
    short_name: "NASA POWER climate",
  };

  const own = new Set([SRC_CLIMATE]);
  writeFileSync("data/observations.csv", toCsv(["place", "indicator", "year", "value", "source", "licence"], mergeRows(readCsv("observations.csv"), rows, own)));
  writeFileSync("data/sources.csv", toCsv(["id", "name", "url", "licence", "short_name"], mergeSources(readCsv("sources.csv"), [source], own)));

  // The 24 monthly indicators: add any that are missing, leave the rest as they are.
  const indicators = readCsv("indicators.csv");
  const have = new Set(indicators.map((i) => i.id));
  const wanted: Row[] = [];
  MONTH_NAMES.forEach((m, i) => {
    wanted.push({ id: rainIndicatorId(i + 1), category: "environmental", label: `Rainfall in ${m}`, unit: "mm", decimals: "0", glossary_id: "rainfall" });
    wanted.push({ id: tempIndicatorId(i + 1), category: "environmental", label: `Mean temperature in ${m}`, unit: "°C", decimals: "1", glossary_id: "mean_temperature" });
  });
  const fresh = wanted.filter((w) => !have.has(w.id));
  if (fresh.length) writeFileSync("data/indicators.csv", toCsv(["id", "category", "label", "unit", "decimals", "glossary_id"], [...indicators, ...fresh]));

  console.log(`Climate point ${lat} N, ${lon} E, ${from}-${to}: wrote ${rows.length} observations, ${fresh.length} new indicators.`);
}

main().catch((e) => {
  console.error(`import-climate FAILED: ${(e as Error).message}`);
  process.exit(1);
});
