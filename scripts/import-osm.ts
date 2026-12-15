// Counts public places mapped on OpenStreetMap inside the Quirino province boundary, through the Overpass API.
// Usage: npm run import:osm -- <OSM relation id of Quirino province>
// Polite: one query at a time, a User-Agent naming the site, a timeout, no retries.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { OSM_KINDS, OSM_NAMED_KINDS, overpassQuery, countElements, overpassProblem } from "../src/lib/osm";
import { mergeRows, toCsv, writeLastChecked, type Row } from "./openstat-parse";
import { todayIso } from "../src/lib/data";

const ENDPOINT = "https://overpass-api.de/api/interpreter";
const UA = "QuirinoAtAGlance-importer (https://quirinoataglance.vercel.app)";
const crlf = (s: string) => s.replace(/\r?\n/g, "\r\n");
const readCsv = (file: string): Row[] => parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });
const LICENCE = "ODbL; © OpenStreetMap contributors";

async function main() {
  const rel = Number(process.argv[2]);
  if (!Number.isInteger(rel) || rel <= 0) throw new Error("give the OpenStreetMap relation id of Quirino province");
  const areaId = 3600000000 + rel;
  const date = todayIso();
  const id = `osm-${date}`;
  const obs: Row[] = [];
  const names: Row[] = [];
  for (const kind of OSM_KINDS) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: overpassQuery(kind, areaId) }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`${kind.indicator}: Overpass answered ${res.status}; nothing written`);
    const json: unknown = await res.json();
    const problem = overpassProblem(json);
    if (problem) throw new Error(`${kind.indicator}: ${problem}; nothing written`);
    const { count, names: n } = countElements(json);
    obs.push({ place: "quirino", indicator: kind.indicator, year: date.slice(0, 4), value: String(count), source: id, licence: LICENCE });
    if (OSM_NAMED_KINDS.includes(kind.indicator)) for (const name of n) names.push({ kind: kind.indicator, name, source: id });
    console.log(`${kind.indicator}: ${count}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  const own = new Set(readCsv("sources.csv").filter((s) => s.id.startsWith("osm-")).map((s) => s.id).concat(id));
  writeFileSync("data/observations.csv", crlf(toCsv(["place", "indicator", "year", "value", "source", "licence"], mergeRows(readCsv("observations.csv"), obs, own))));
  const src = { id, name: `OpenStreetMap, read through the Overpass API on ${date} within the Quirino province boundary (relation ${rel}); counts what is mapped on that date`, url: "https://www.openstreetmap.org/copyright", licence: LICENCE, short_name: "OpenStreetMap contributors" };
  writeFileSync("data/sources.csv", crlf(toCsv(["id", "name", "url", "licence", "short_name"], [...readCsv("sources.csv").filter((s) => !own.has(s.id)), src])));
  writeFileSync("data/osm-names.csv", crlf(toCsv(["kind", "name", "source"], names)));
  writeLastChecked("data", date);
}

main().catch((e) => {
  console.error(`import-osm FAILED: ${(e as Error).message}`);
  process.exit(1);
});
