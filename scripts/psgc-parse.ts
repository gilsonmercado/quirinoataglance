// Helpers for the PSGC import: no network. Reads PSA's PSGC publication datafile (an .xlsx, which is a zip of XML).
// The file is untrusted data: it is only ever read as text and numbers, never run.
import { inflateRawSync } from "node:zlib";
import type { Row } from "./openstat-parse";

export const PSGC_SHEET = "PSGC";
export const PSGC_POP_HEADER = "2020 Population";
export const SRC_PSGC = "psa-psgc-4q-2023";
export const ARCHIVE_URL = "https://web.archive.org/web/20240123092243/https://psa.gov.ph/system/files/scd/PSGC-4Q-2023-Publication-Datafile.xlsx";
export const SRC_PSGC_NAME = `PSA, Philippine Standard Geographic Code (PSGC) publication datafile, 4th quarter 2023. Column ${PSGC_POP_HEADER} gives barangay population from the 2020 Census of Population and Housing. Column Income Classification gives the income class of the province. This site read the Internet Archive copy of 23 January 2024`;

// ---- zip: read one entry by name (stored or deflated), through the central directory ----
export function zipEntry(zip: Buffer, name: string): Buffer {
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip file (no end-of-directory record)");
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("zip central directory is damaged");
    const method = zip.readUInt16LE(p + 10);
    const csize = zip.readUInt32LE(p + 20);
    const nlen = zip.readUInt16LE(p + 28);
    const elen = zip.readUInt16LE(p + 30);
    const clen = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const entry = zip.toString("utf8", p + 46, p + 46 + nlen);
    if (entry === name) {
      const dataStart = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(dataStart, dataStart + csize);
      if (method === 0) return Buffer.from(data);
      if (method === 8) return inflateRawSync(data);
      throw new Error(`zip entry ${name}: unsupported method ${method}`);
    }
    p += 46 + nlen + elen + clen;
  }
  throw new Error(`zip has no entry ${name}`);
}

const unxml = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) =>
    e === "amp" ? "&" : e === "lt" ? "<" : e === "gt" ? ">" : e === "quot" ? '"' : e === "apos" ? "'" : String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))));

export function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
}

// Which worksheet file a sheet name points to (workbook.xml names it, workbook.xml.rels locates it).
export function sheetPath(workbookXml: string, relsXml: string, sheet: string): string {
  const tag = [...workbookXml.matchAll(/<sheet\s[^>]*>/g)].map((m) => m[0]).find((t) => unxml(/\sname="([^"]*)"/.exec(t)?.[1] ?? "") === sheet);
  if (!tag) throw new Error(`workbook has no sheet named "${sheet}"`);
  const rid = /\sr:id="([^"]*)"/.exec(tag)?.[1];
  const rel = [...relsXml.matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((t) => /\sId="([^"]*)"/.exec(t)?.[1] === rid);
  const target = rel && /\sTarget="([^"]*)"/.exec(rel)?.[1];
  if (!target) throw new Error(`no file for sheet "${sheet}"`);
  return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
}

const colIndex = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

// Every row as an array of cell texts (shared strings resolved; numbers as written).
export function sheetRows(sheetXml: string, strings: string[]): string[][] {
  const rows: string[][] = [];
  for (const r of sheetXml.matchAll(/<row\s[^>]*>([\s\S]*?)<\/row>/g)) {
    const out: string[] = [];
    for (const c of r[1].matchAll(/<c\s+r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = /<v>([\s\S]*?)<\/v>/.exec(c[3] ?? "");
      const inline = /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[3] ?? "");
      const isString = /\bt="s"/.test(c[2]);
      const text = v ? (isString ? strings[Number(v[1])] ?? "" : unxml(v[1])) : inline ? unxml(inline[1]) : "";
      out[colIndex(c[1])] = text;
    }
    rows.push(Array.from(out, (x) => x ?? ""));
  }
  return rows;
}

// `raw` is the cell text; `pop` is null when it is empty or not a whole number (other provinces have "-" cells).
export type PsgcRow = { code: string; name: string; level: string; pop: number | null; raw: string };

// The PSGC sheet: header row, then one row per place. Finds the columns by their header text, so a moved column is
// found and a renamed one stops the import.
export function psgcRows(rows: string[][], popHeader = PSGC_POP_HEADER): PsgcRow[] {
  const norm = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const h = rows.findIndex((r) => r.some((c) => norm(c) === "10-digit PSGC"));
  if (h < 0) throw new Error('PSGC sheet: no header row with "10-digit PSGC"');
  const head = rows[h].map(norm);
  const col = (t: string) => {
    const hits = head.flatMap((c, i) => (c === t ? [i] : []));
    if (hits.length !== 1) throw new Error(`PSGC sheet: column "${t}" must appear exactly once, found ${hits.length}`);
    return hits[0];
  };
  const [cCode, cName, cLevel, cPop] = [col("10-digit PSGC"), col("Name"), col("Geographic Level"), col(popHeader)];
  const out: PsgcRow[] = [];
  for (const r of rows.slice(h + 1)) {
    const code = norm(r[cCode]);
    if (!code) continue;
    if (!/^\d{10}$/.test(code)) throw new Error(`PSGC sheet: "${code}" is not a 10-digit code`);
    const t = norm(r[cPop]);
    out.push({ code, name: norm(r[cName]), level: norm(r[cLevel]), pop: /^\d+$/.test(t) ? Number(t) : null, raw: t });
  }
  return out;
}

export type Selected = { province: PsgcRow; towns: PsgcRow[]; barangays: PsgcRow[] };

// Rows under a province, chosen by code prefix (province 0205700000 owns every code starting 02057).
export function selectProvince(rows: PsgcRow[], provinceCode: string): Selected {
  const provinces = rows.filter((r) => r.code === provinceCode);
  if (provinces.length !== 1 || provinces[0].level !== "Prov") throw new Error(`province ${provinceCode} must appear exactly once as "Prov"`);
  const prefix = provinceCode.slice(0, 5);
  const under = rows.filter((r) => r.code.startsWith(prefix) && r.code !== provinceCode);
  const bad = [provinces[0], ...under].filter((r) => r.raw !== "" && r.pop === null);
  if (bad.length) throw new Error(`${bad[0].code} ${bad[0].name}: "${bad[0].raw}" is not a whole number`);
  return { province: provinces[0], towns: under.filter((r) => r.level === "Mun" || r.level === "City"), barangays: under.filter((r) => r.level === "Bgy") };
}

// A barangay belongs to the town whose code is the first 7 digits plus 000.
const townOf = (code: string) => `${code.slice(0, 7)}000`;

// Every town's barangays must add up to the town's count in the file and to the count we already hold;
// the towns must add up to the province. Returns the problems (empty when all agree).
export function checkSums(sel: Selected, known: Map<string, number>, provinceKnown: number): string[] {
  const problems: string[] = [];
  const need = (r: PsgcRow) => r.pop ?? NaN;
  for (const t of sel.towns) {
    const bs = sel.barangays.filter((b) => townOf(b.code) === t.code);
    const sum = bs.reduce((s, b) => s + (b.pop ?? 0), 0);
    if (bs.some((b) => b.pop === null)) problems.push(`${t.name}: a barangay has no 2020 count`);
    if (sum !== need(t)) problems.push(`${t.name}: barangays sum ${sum} but the file's town row says ${t.pop}`);
    const k = known.get(t.code);
    if (k === undefined) problems.push(`${t.name} (${t.code}): not among the towns already in the data`);
    else if (k !== t.pop) problems.push(`${t.name}: the file says ${t.pop} but the data already holds ${k}`);
  }
  const townSum = sel.towns.reduce((s, t) => s + (t.pop ?? 0), 0);
  if (townSum !== provinceKnown) problems.push(`towns sum ${townSum} but the province in the data is ${provinceKnown}`);
  if (sel.province.pop !== provinceKnown) problems.push(`the file's province row says ${sel.province.pop} but the data holds ${provinceKnown}`);
  if (sel.barangays.some((b) => !sel.towns.some((t) => t.code === townOf(b.code)))) problems.push("a barangay is not under any town of the province");
  return problems;
}

export function readPsgcWorkbook(xlsx: Buffer): PsgcRow[] {
  const wb = zipEntry(xlsx, "xl/workbook.xml").toString("utf8");
  const rels = zipEntry(xlsx, "xl/_rels/workbook.xml.rels").toString("utf8");
  const strings = sharedStrings(zipEntry(xlsx, "xl/sharedStrings.xml").toString("utf8"));
  return psgcRows(sheetRows(zipEntry(xlsx, sheetPath(wb, rels, PSGC_SHEET)).toString("utf8"), strings));
}

export type { Row };
