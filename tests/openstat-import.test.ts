import { describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseTable,
  findOnce,
  childrenOf,
  checkTownSum,
  codeIndex,
  mergeRows,
  toCsv,
  num,
  checkSameNames,
  checkSum,
  mergeSources,
  SHORT_NAMES,
  writeLastChecked,
} from "../scripts/openstat-parse";

const T2024 = `"Geographic Location","Total Population","Household Population","Number of Households"
"..Region II",300,290,90
"....Batanes",10,10,3
"........Quirino",2,2,1
"....Quirino",100,98,30
"......Aglipay",60,59,18
"........Dagupan",5,5,2
"........Dumabel",7,7,2
"......Cabarroguis",40,39,12
"........Zamora",40,39,12
"....Isabela",190,182,57
"......Quirino",12,12,4
`;

describe("parseTable", () => {
  it("reads labels, depth by leading dots, and integer values", () => {
    const rows = parseTable(T2024);
    expect(rows[3]).toMatchObject({ name: "Quirino", dots: 4, values: { "Total Population": 100, "Number of Households": 30 } });
    expect(rows[2]).toMatchObject({ name: "Quirino", dots: 8 });
  });
  it("fails loudly on a non-integer value", () => {
    expect(() => parseTable(`"Geographic Location","Total Population"\n"....Quirino",12.5\n`)).toThrow(/not an integer/);
    expect(() => parseTable(`"Geographic Location","Total Population"\n"....Quirino",1,234\n`)).toThrow();
    expect(() => parseTable(`"Geographic Location","Total Population"\n"....Quirino",..\n`)).toThrow(/not an integer/);
  });
});

describe("findOnce", () => {
  it("matches only the 4-dot province row, ignoring barangay and municipality namesakes", () => {
    const rows = parseTable(T2024);
    expect(rows[findOnce(rows, "Quirino", 4)].values["Total Population"]).toBe(100);
  });
  it("throws when missing or duplicated", () => {
    const rows = parseTable(T2024);
    expect(() => findOnce(rows, "Nowhere", 4)).toThrow(/exactly once.*found 0/);
    const dup = parseTable(T2024 + `"....Quirino",1,1,1\n`);
    expect(() => findOnce(dup, "Quirino", 4)).toThrow(/exactly once.*found 2/);
  });
});

describe("childrenOf and checkTownSum", () => {
  it("stops at the next province and separates towns from barangays", () => {
    const rows = parseTable(T2024);
    const kids = childrenOf(rows, findOnce(rows, "Quirino", 4));
    expect(kids.towns.map((t) => t.name)).toEqual(["Aglipay", "Cabarroguis"]);
    expect(kids.barangays).toHaveLength(3);
  });
  it("passes when towns sum to the province and throws, printing both, otherwise", () => {
    const rows = parseTable(T2024);
    const p = rows[findOnce(rows, "Quirino", 4)];
    const { towns } = childrenOf(rows, findOnce(rows, "Quirino", 4));
    expect(() => checkTownSum(p, towns)).not.toThrow();
    const bad = { ...p, values: { ...p.values, "Total Population": 101 } };
    expect(() => checkTownSum(bad, towns)).toThrow(/town sum 100.*province 101/);
  });
});

describe("codeIndex", () => {
  it("pairs json-stat2 codes with labels in order and rejects a mismatch", () => {
    const js = { dimension: { "Geographic Location": { category: { index: ["A", "B"], label: { A: "..R", B: "....Q" } } } } };
    expect(codeIndex(js, ["..R", "....Q"])).toEqual(["A", "B"]);
    expect(() => codeIndex(js, ["..R", "....X"])).toThrow(/does not match/);
  });
});

describe("mergeRows and toCsv", () => {
  it("replaces only its own rows, so re-running adds no duplicates", () => {
    const existing = [
      { place: "x", indicator: "a", year: "2020", value: "1", source: "mine", licence: "L" },
      { place: "x", indicator: "b", year: "2020", value: "2", source: "other", licence: "L" },
    ];
    const fresh = [{ place: "x", indicator: "a", year: "2020", value: "9", source: "mine", licence: "L" }];
    const once = mergeRows(existing, fresh, new Set(["mine"]));
    const twice = mergeRows(once, fresh, new Set(["mine"]));
    expect(twice).toEqual(once);
    expect(once).toHaveLength(2);
    expect(once.find((r) => r.source === "mine")?.value).toBe("9");
  });
  it("quotes fields with commas or quotes", () => {
    expect(toCsv(["a", "b"], [{ a: "x,y", b: 'q"r' }])).toBe('a,b\n"x,y","q""r"\n');
  });
});

const DEC = `"Geographic Location","Land Area","2024 Population Density","Percent Urban"
"....Quirino",10.50,67,9.93
"......Aglipay",4.25,107,0.00
"......Cabarroguis",6.25,145,21.38
"....Isabela",5.00,1,2.50
`;

describe("decimals (wave 2)", () => {
  it("rejects decimals unless asked, and then reads them as published", () => {
    expect(() => parseTable(DEC)).toThrow(/not an integer/);
    const rows = parseTable(DEC, { decimals: true });
    expect(rows[0].values["Land Area"]).toBe(10.5);
    expect(rows[2].values["Percent Urban"]).toBe(21.38);
    expect(rows[1].values["Percent Urban"]).toBe(0);
    expect(parseTable(`"G","V"\n"....Q",-0.8\n`, { decimals: true })[0].values.V).toBe(-0.8);
    expect(() => parseTable(`"G","V"\n"....Q",1.2.3\n`, { decimals: true })).toThrow(/not a number/);
    expect(() => parseTable(`"G","V"\n"....Q",..\n`, { decimals: true })).toThrow(/not a number/);
  });
});

describe("num", () => {
  it("returns a column value and throws when the column is missing", () => {
    const rows = parseTable(DEC, { decimals: true });
    expect(num(rows[0], "2024 Population Density")).toBe(67);
    expect(() => num(rows[0], "2030 Population Density")).toThrow(/column "2030 Population Density".*Quirino/);
  });
});

describe("checkSameNames", () => {
  it("passes for the same towns in any order and names both lists on a mismatch", () => {
    const rows = parseTable(DEC, { decimals: true });
    const kids = childrenOf(rows, 0).towns;
    expect(() => checkSameNames("land table", kids, ["Cabarroguis", "Aglipay"])).not.toThrow();
    expect(() => checkSameNames("land table", kids, ["Aglipay", "Diffun"])).toThrow(/land table.*Aglipay, Cabarroguis.*Aglipay, Diffun/);
  });
});

describe("checkSum", () => {
  it("compares decimals without float noise and prints both totals", () => {
    const rows = parseTable(DEC, { decimals: true });
    const kids = childrenOf(rows, 0).towns;
    expect(() => checkSum("Land Area", rows[0], kids)).not.toThrow();
    const bad = { ...rows[0], values: { ...rows[0].values, "Land Area": 10.6 } };
    expect(() => checkSum("Land Area", bad, kids)).toThrow(/Land Area: town sum 10.5 != province 10.6/);
  });
});

import { LAND_AREA_YEAR, LAND_AREA_SOURCE_NAME } from "../scripts/openstat-parse";
import { readFileSync } from "node:fs";
import { parse as parseCsv } from "csv-parse/sync";

describe("land area year and source", () => {
  it("is dated 2019, the DENR LMB masterlist year, not the 2024 census year", () => {
    expect(LAND_AREA_YEAR).toBe(2019);
  });
  it("credits the DENR Land Management Bureau 2019 masterlist and the OpenSTAT table", () => {
    expect(LAND_AREA_SOURCE_NAME).toMatch(/Land Management Bureau/);
    expect(LAND_AREA_SOURCE_NAME).toMatch(/2019 Masterlist of Land Areas/);
    expect(LAND_AREA_SOURCE_NAME).toMatch(/2015, 2020, and 2024/);
    expect(LAND_AREA_SOURCE_NAME).not.toMatch(/not stated/);
  });
  it("imported data has land area only under 2019 and the land-area source", () => {
    const rows = parseCsv(readFileSync("data/observations.csv", "utf8"), { columns: true }) as Record<string, string>[];
    const land = rows.filter((r) => r.indicator === "land_area_km2");
    expect(land.length).toBe(7);
    for (const r of land) {
      expect(r.year).toBe("2019");
      expect(r.source).toBe("psa-openstat-land-area");
    }
    const srcs = parseCsv(readFileSync("data/sources.csv", "utf8"), { columns: true }) as Record<string, string>[];
    expect(srcs.some((s) => /masterlist year not stated/i.test(s.name))).toBe(false);
  });
});

describe("short source names", () => {
  const own = new Set(Object.keys(SHORT_NAMES));
  const fresh = [{ id: "psa-openstat-popcen-2024", name: "Long", url: "https://x.org/", licence: "L" }];
  it("gives every imported source a short name, one line and shorter than a table title", () => {
    expect(own.size).toBe(9);
    for (const v of Object.values(SHORT_NAMES)) expect(v).toMatch(/^[^\n]{3,60}$/);
    expect(new Set(Object.values(SHORT_NAMES)).size).toBe(9);
  });
  it("writes short_name for own rows and keeps the column and value for other rows", () => {
    const existing = [
      { id: "mine", name: "Mine", url: "https://m.org/", licence: "L", short_name: "Mine short" },
      { id: "psa-openstat-popcen-2024", name: "Old", url: "https://x.org/", licence: "L", short_name: "stale" },
    ];
    const out = mergeSources(existing, fresh, own);
    expect(out.find((r) => r.id === "mine")!.short_name).toBe("Mine short");
    expect(out.filter((r) => r.id === "psa-openstat-popcen-2024")).toHaveLength(1);
    expect(out.find((r) => r.id === "psa-openstat-popcen-2024")!.short_name).toBe("PSA OpenSTAT, 2024 census");
  });
  it("is idempotent", () => {
    const once = mergeSources([], fresh, own);
    expect(mergeSources(once, fresh, own)).toEqual(once);
  });
  it("data/sources.csv has a short name on every row", () => {
    const srcs = parseCsv(readFileSync("data/sources.csv", "utf8"), { columns: true }) as Record<string, string>[];
    for (const s of srcs) expect(s.short_name, s.id).toBeTruthy();
  });
});

describe("writeLastChecked", () => {
  it("writes the given ISO date with a newline, and is idempotent within a day", () => {
    const dir = mkdtempSync(join(tmpdir(), "qag-lc-"));
    writeLastChecked(dir, "2026-12-09");
    expect(readFileSync(join(dir, "last-checked.txt"), "utf8")).toBe("2026-12-09\n");
    writeLastChecked(dir, "2026-12-09");
    expect(readFileSync(join(dir, "last-checked.txt"), "utf8")).toBe("2026-12-09\n");
    writeLastChecked(dir, "2026-12-10");
    expect(readFileSync(join(dir, "last-checked.txt"), "utf8")).toBe("2026-12-10\n");
  });
  it("the importer calls it after the data files are written", () => {
    const src = readFileSync("scripts/import-openstat.ts", "utf8");
    expect(src).toMatch(/writeLastChecked\(/);
    expect(src.indexOf("writeLastChecked(")).toBeGreaterThan(src.indexOf('"data/places.csv"'));
  });
});
