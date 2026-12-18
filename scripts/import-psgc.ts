// Adds each barangay's 2020 population from PSA's PSGC publication datafile (4th quarter 2023).
// Usage: npm run import:psgc -- <path to PSGC-4Q-2023-Publication-Datafile.xlsx>
// The file is read only as data. Nothing is fetched. If any sum fails nothing is written.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { todayIso } from "../src/lib/data";
import { matchByPsgc, mergeSources, toCsv, writeLastChecked, type Row } from "./openstat-parse";
import { readPsgcWorkbook, selectProvince, checkSums, PSGC_POP_HEADER } from "./psgc-parse";

export const SRC_PSGC = "psa-psgc-4q-2023";
export const ARCHIVE_URL = "https://web.archive.org/web/20240123092243/https://psa.gov.ph/system/files/scd/PSGC-4Q-2023-Publication-Datafile.xlsx";
export const SRC_PSGC_NAME = `PSA, Philippine Standard Geographic Code (PSGC) publication datafile, 4th quarter 2023, column ${PSGC_POP_HEADER}: barangay population from the 2020 Census of Population and Housing; read in the Internet Archive copy of 23 January 2024`;
const LICENCE = "No licence stated by PSA; attributed to PSA";
const crlf = (s: string) => s.replace(/\r?\n/g, "\r\n");
const readCsv = (file: string): Row[] => parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });

function main() {
  const path = process.argv[2];
  if (!path) throw new Error("give the path of the PSGC .xlsx file");
  const places = readCsv("places.csv");
  const obsAll = readCsv("observations.csv");
  const province = places.find((p) => p.type === "province")!;
  const sel = selectProvince(readPsgcWorkbook(readFileSync(path)), province.psgc);
  const town = new Map(places.filter((p) => p.type === "municipality").map((p) => [p.psgc, p.id]));
  const known = new Map<string, number>();
  for (const [code, id] of town) {
    const o = obsAll.filter((r) => r.place === id && r.indicator === "population" && r.year === "2020");
    if (o.length !== 1) throw new Error(`${id}: expected one 2020 population, found ${o.length}`);
    known.set(code, Number(o[0].value));
  }
  const pk = obsAll.filter((r) => r.place === province.id && r.indicator === "population" && r.year === "2020");
  if (pk.length !== 1) throw new Error("expected one 2020 population for the province");
  const problems = checkSums(sel, known, Number(pk[0].value));
  if (problems.length) throw new Error(`sums do not agree, nothing written:\n  ${problems.join("\n  ")}`);

  const { matched, unmatched } = matchByPsgc(sel.barangays, places);
  const withCount = matched.filter((m) => m.item.pop !== null);
  const ours = places.filter((p) => p.type === "barangay");
  const missingInFile = ours.filter((p) => !sel.barangays.some((b) => b.code === p.psgc));
  const fresh: Row[] = withCount.map((m) => ({ place: m.id, indicator: "population", year: "2020", value: String(m.item.pop), source: SRC_PSGC, licence: LICENCE }));
  const own = new Set([SRC_PSGC]);
  writeFileSync("data/observations.csv", crlf(toCsv(["place", "indicator", "year", "value", "source", "licence"], [...obsAll.filter((r) => !(own.has(r.source) && r.indicator === "population")), ...fresh])));
  const src = [{ id: SRC_PSGC, name: SRC_PSGC_NAME, url: ARCHIVE_URL, licence: LICENCE, short_name: "PSA PSGC 4Q 2023, 2020 census (barangays)" }];
  writeFileSync("data/sources.csv", crlf(toCsv(["id", "name", "url", "licence", "short_name"], mergeSources(readCsv("sources.csv"), src, own))));
  writeLastChecked("data", todayIso());
  console.log(`towns add up to ${pk[0].value}; ${sel.barangays.length} barangays in the file, ${fresh.length} written`);
  console.log(`in the file but not in our data: ${unmatched.map((u) => `${u.code} ${u.name}`).join("; ") || "none"}`);
  console.log(`in our data but not in the file: ${missingInFile.map((p) => `${p.psgc} ${p.name}`).join("; ") || "none"}`);
}

try {
  main();
} catch (e) {
  console.error(`import-psgc FAILED: ${(e as Error).message}`);
  process.exit(1);
}
