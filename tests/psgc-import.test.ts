import { describe, it, expect } from "vitest";
import { deflateRawSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { zipEntry, sharedStrings, sheetPath, sheetRows, psgcRows, selectProvince, checkSums } from "../scripts/psgc-parse";
import { matchByPsgc } from "../scripts/openstat-parse";

// A tiny zip: one stored and one deflated entry.
function makeZip(entries: [string, string, boolean][]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text, deflate] of entries) {
    const raw = Buffer.from(text);
    const data = deflate ? deflateRawSync(raw) : raw;
    const n = Buffer.from(name);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(deflate ? 8 : 0, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(deflate ? 8 : 0, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, n, data);
    central.push(ch, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

describe("zip and sheet reading", () => {
  it("reads stored and deflated entries by name, and rejects a missing one", () => {
    const z = makeZip([["a.txt", "hello", false], ["dir/b.xml", "<x>world</x>".repeat(20), true]]);
    expect(zipEntry(z, "a.txt").toString()).toBe("hello");
    expect(zipEntry(z, "dir/b.xml").toString()).toBe("<x>world</x>".repeat(20));
    expect(() => zipEntry(z, "c")).toThrow(/no entry c/);
    expect(() => zipEntry(Buffer.from("nope"), "a")).toThrow(/not a zip/);
  });
  it("joins shared-string pieces and unescapes", () => {
    expect(sharedStrings('<sst><si><t>A &amp; B</t></si><si><r><t>Pob</t></r><r><t xml:space="preserve">. 1</t></r></si></sst>')).toEqual(["A & B", "Pob. 1"]);
  });
  it("finds a sheet's file by its name", () => {
    const wb = '<sheets><sheet name="Notes" sheetId="5" r:id="rId9"/><sheet name="PSGC" sheetId="6" r:id="rId4"/></sheets>';
    const rels = '<Relationships><Relationship Id="rId4" Type="x" Target="worksheets/sheet4.xml"/><Relationship Id="rId9" Target="worksheets/sheet5.xml"/></Relationships>';
    expect(sheetPath(wb, rels, "PSGC")).toBe("xl/worksheets/sheet4.xml");
    expect(() => sheetPath(wb, rels, "Nope")).toThrow(/no sheet named/);
  });
  it("puts cells in their columns, leaving gaps empty", () => {
    const xml = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1"><v>42</v></c><c r="D1"/></row>';
    expect(sheetRows(xml, ["x"])).toEqual([["x", "", "42", ""]]);
  });
});

const H = ["10-digit PSGC", "Name", "Correspondence Code", "Geographic Level", "Old names", "City Class", "Income\nClassification", "Urban / Rural\n(based on 2020 CPH)", "2015 Population", "", "2020 Population"];
const row = (code: string, name: string, level: string, pop: string) => [code, name, "", level, "", "", "", "", "", "", pop];
const SHEET = [
  ["junk"],
  H,
  row("0100000000", "Region I", "Reg", "999"),
  row("0205700000", "Quirino", "Prov", "30"),
  row("0205701000", "Aglipay ", "Mun", "10"),
  row("0205701001", "Dagupan", "Bgy", "4"),
  row("0205701002", "Dumabel", "Bgy", "6"),
  row("0205703000", "Diffun", "Mun", "20"),
  row("0205703001", "Aklan", "Bgy", "20"),
  row("0205800000", "Other", "Prov", "5"),
];

describe("psgcRows and selectProvince", () => {
  it("finds columns by header text and trims names", () => {
    const r = psgcRows(SHEET);
    expect(r[1]).toEqual({ code: "0205700000", name: "Quirino", level: "Prov", pop: 30, raw: "30" });
    expect(r[2].name).toBe("Aglipay");
  });
  it("stops when the 2020 column is missing, repeated or not a number", () => {
    expect(() => psgcRows(SHEET, "2024 Population")).toThrow(/exactly once, found 0/);
    const odd = [H, row("0205700000", "Quirino", "Prov", "3"), row("0205701001", "X", "Bgy", "1,5")];
    expect(() => selectProvince(psgcRows(odd), "0205700000")).toThrow(/"1,5" is not a whole number/);
    expect(psgcRows([H, row("0301420060", "Y", "Bgy", "-")])[0].pop).toBeNull(); // another province: ignored
    expect(() => psgcRows([H, row("205701001", "X", "Bgy", "1")])).toThrow(/10-digit/);
  });
  it("takes the towns and barangays under the province by code, not those of other provinces", () => {
    const s = selectProvince(psgcRows(SHEET), "0205700000");
    expect(s.towns.map((t) => t.name)).toEqual(["Aglipay", "Diffun"]);
    expect(s.barangays.map((b) => b.code)).toEqual(["0205701001", "0205701002", "0205703001"]);
    expect(() => selectProvince(psgcRows(SHEET), "0299900000")).toThrow(/exactly once/);
  });
});

describe("checkSums", () => {
  const sel = () => selectProvince(psgcRows(SHEET), "0205700000");
  const known = new Map([["0205701000", 10], ["0205703000", 20]]);
  it("is empty when barangays, towns and province agree", () => {
    expect(checkSums(sel(), known, 30)).toEqual([]);
  });
  it("names a town whose barangays do not add up", () => {
    const bad = psgcRows(SHEET.map((r) => (r[0] === "0205701002" ? row("0205701002", "Dumabel", "Bgy", "7") : r)));
    expect(checkSums(selectProvince(bad, "0205700000"), known, 30).join()).toMatch(/Aglipay: barangays sum 11 but the file's town row says 10/);
  });
  it("names a town that differs from the count already in the data, and a wrong province total", () => {
    const p = checkSums(sel(), new Map([["0205701000", 11], ["0205703000", 20]]), 31).join("\n");
    expect(p).toMatch(/Aglipay: the file says 10 but the data already holds 11/);
    expect(p).toMatch(/towns sum 30 but the province in the data is 31/);
  });
  it("reports a barangay with no count", () => {
    const blank = psgcRows(SHEET.map((r) => (r[0] === "0205701002" ? row("0205701002", "Dumabel", "Bgy", "") : r)));
    expect(checkSums(selectProvince(blank, "0205700000"), known, 30).join()).toMatch(/no 2020 count/);
  });
});

describe("barangay 2020 rows in the data", () => {
  const read = (f: string): Record<string, string>[] => parse(readFileSync(`data/${f}`, "utf8"), { columns: true, skip_empty_lines: true, bom: true });
  const obs = read("observations.csv");
  const places = read("places.csv");
  it("come from the PSGC source and add up to each town's 2020 count", () => {
    const rows = obs.filter((o) => o.source === "psa-psgc-4q-2023" && o.indicator !== "income_class");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.indicator === "population" && r.year === "2020")).toBe(true);
    for (const t of places.filter((p) => p.type === "municipality")) {
      const sum = rows.filter((r) => places.find((p) => p.id === r.place)?.parent === t.id).reduce((s, r) => s + Number(r.value), 0);
      const town = obs.find((o) => o.place === t.id && o.indicator === "population" && o.year === "2020")!;
      expect(sum, t.id).toBe(Number(town.value));
    }
  });
  it("has the source row with the archive address", () => {
    const s = read("sources.csv").find((x) => x.id === "psa-psgc-4q-2023")!;
    expect(s.url).toMatch(/^https:\/\/web\.archive\.org\/web\/20240123092243\//);
    expect(s.name).toContain("2020 Population");
  });
  it("matches by code (the helper used by the import)", () => {
    expect(matchByPsgc([{ code: "0205701001", name: "x" }], places).matched).toHaveLength(1);
  });
});
