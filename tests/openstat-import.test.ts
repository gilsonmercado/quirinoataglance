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
  yearbookPopulation,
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
    expect(own.size).toBe(18);
    for (const v of Object.values(SHORT_NAMES)) expect(v).toMatch(/^[^\n]{3,60}$/);
    expect(new Set(Object.values(SHORT_NAMES)).size).toBe(18);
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
  it("keeps the existing order: own rows are replaced in place, new ones go last", () => {
    const row = (id: string, name = id) => ({ id, name, url: "https://x.org/", licence: "L", short_name: "s" });
    const mine = new Set(["a", "c", "new"]);
    const out = mergeSources([row("a"), row("b"), row("c"), row("d")], [row("c", "C2"), row("a", "A2"), row("new")], mine);
    expect(out.map((r) => r.id)).toEqual(["a", "b", "c", "d", "new"]);
    expect(out.find((r) => r.id === "a")!.name).toBe("A2");
    expect(out.find((r) => r.id === "c")!.name).toBe("C2");
  });
  it("drops an old own row that the new read no longer has", () => {
    const row = (id: string) => ({ id, name: id, url: "https://x.org/", licence: "L", short_name: "s" });
    expect(mergeSources([row("x"), row("old"), row("y")], [row("new")], new Set(["old", "new"])).map((r) => r.id)).toEqual(["x", "y", "new"]);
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

// ---- age structure counts ----
import { ageGroups2024, ageGroups2020, broadAges, AGE_SPEC_2024, AGE_SPEC_2020 } from "../scripts/openstat-parse";

const L24 = ["Under 5", "5 - 9", "10 - 14", "15 - 19", "20 - 24", "25 - 29", "30 - 34", "35 - 39", "40 - 44", "45 - 49", "50 - 54", "55 - 59", "60 - 64", "65 - 69", "70 - 74", "75 - 79", "80 - 84", "85 and over"];
const age24 = (vals: number[], total: number, extra = "") =>
  `"Age Group","Geographic Location","Both Sexes","Male","Female"\n` +
  `"All Ages","....Quirino",${total},0,0\n"All Ages","......Quirino",9,9,9\n` +
  L24.map((l, i) => `"${l}","....Quirino",${vals[i]},0,0\n"${l}","......Quirino",1,1,1\n`).join("") + extra;
const V24 = L24.map((_, i) => i + 1); // 1..18, sum 171

describe("age groups 2024 (long csv)", () => {
  it("reads both-sex counts of the 4-dot province row only", () => {
    const a = ageGroups2024(age24(V24, 171), "Quirino");
    expect(a.total).toBe(171);
    expect(a.groups["Under 5"]).toBe(1);
    expect(a.groups["85 and over"]).toBe(18);
  });
  it("fails when a group is duplicated or missing for the province", () => {
    expect(() => ageGroups2024(age24(V24, 171, `"5 - 9","....Quirino",4,0,0\n`), "Quirino")).toThrow(/exactly once/);
    expect(() => ageGroups2024(`"Age Group","Geographic Location","Both Sexes"\n"All Ages","....Batanes",1\n`, "Quirino")).toThrow(/Quirino/);
  });
});

const L20 = ["Below 5", "5-9", "10-14", "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80 years old and over"];
const age20 = (vals: number[], total: number) =>
  `"Parameter","Geographic Location",` + ["All Ages", ...L20].map((l) => `"Both Sexes ${l}"`).join(",") + `,"Male All Ages"\n` +
  `"Total Population","....Quirino",999,${vals.map(() => 9).join(",")},5\n` +
  `"Household Population","....Quirino",${total},${vals.join(",")},7\n` +
  `"Household Population","......Quirino",1,${vals.map(() => 1).join(",")},1\n`;
const V20 = L20.map((_, i) => i + 1); // sum 153

describe("age groups 2020 (wide csv)", () => {
  it("reads the Both Sexes columns of the chosen parameter for the province row", () => {
    const a = ageGroups2020(age20(V20, 153), "Quirino", "Household Population");
    expect(a.total).toBe(153);
    expect(a.groups["Below 5"]).toBe(1);
    expect(a.groups["80 years old and over"]).toBe(17);
    expect(Object.keys(a.groups)).toHaveLength(17);
  });
  it("fails when the parameter row is missing", () => {
    expect(() => ageGroups2020(age20(V20, 153), "Quirino", "Nope")).toThrow(/exactly once/);
  });
});

describe("broadAges", () => {
  it("sums the published five-year groups into under 15, 15 to 64, 65 and over", () => {
    const b = broadAges(ageGroups2024(age24(V24, 171), "Quirino"), AGE_SPEC_2024);
    expect(b).toEqual({ under15: 1 + 2 + 3, age15_64: 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12 + 13, age65plus: 14 + 15 + 16 + 17 + 18, total: 171 });
    const c = broadAges(ageGroups2020(age20(V20, 153), "Quirino", "Household Population"), AGE_SPEC_2020);
    expect(c).toEqual({ under15: 6, age15_64: 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12 + 13, age65plus: 14 + 15 + 16 + 17, total: 153 });
  });
  it("fails loudly, printing both numbers, when the groups do not add up to the published total", () => {
    expect(() => broadAges(ageGroups2024(age24(V24, 172), "Quirino"), AGE_SPEC_2024)).toThrow(/171.*172|172.*171/);
  });
  it("fails when the table has a group the spec does not know, or lacks one", () => {
    const a = ageGroups2024(age24(V24, 171), "Quirino");
    expect(() => broadAges({ ...a, groups: { ...a.groups, "90 plus": 0 } }, AGE_SPEC_2024)).toThrow(/90 plus/);
    const { ["5 - 9"]: _x, ...rest } = a.groups;
    expect(() => broadAges({ ...a, groups: rest }, AGE_SPEC_2024)).toThrow(/5 - 9/);
  });
});

describe("age data in the repository", () => {
  const rows = () => parseCsv(readFileSync("data/observations.csv", "utf8"), { columns: true }) as Record<string, string>[];
  it("has the three counts for 2020 and 2024 under the age sources, for the province only", () => {
    for (const [ind, src] of [["age_under15_count", ""], ["age_15_64_count", ""], ["age_65plus_count", ""]]) {
      const r = rows().filter((x) => x.indicator === ind);
      expect(r.map((x) => x.year).sort(), ind).toEqual(["2020", "2024"]);
      for (const x of r) {
        expect(x.place).toBe("quirino");
        expect(x.source).toBe(`psa-openstat-age-${x.year}`);
        expect(x.value).toMatch(/^\d+$/);
      }
      void src;
    }
  });
  it("household population of both years adds up", () => {
    const get = (ind: string, y: string) => Number(rows().find((x) => x.indicator === ind && x.year === y)!.value);
    for (const y of ["2020", "2024"]) {
      expect(get("age_under15_count", y) + get("age_15_64_count", y) + get("age_65plus_count", y)).toBe(y === "2020" ? 203530 : 210616);
    }
  });
  it("has no percentage figures", () => {
    expect(rows().some((x) => /^age_.*_pct$/.test(x.indicator))).toBe(false);
  });
});

const YB = `"Region","Population 2000","Population 2007","Population 2010","Population 2015","Population 2020","Population 2024","Land area 2000"
"Philippines",100.00,200.00,300.00,400.00,500.00,600.00,.
"....Isabela",10.00,20.00,30.00,40.00,50.00,60.00,.
"......Quirino",1.00,2.00,3.00,4.00,5.00,6.00,.
"....Quirino",148575.00,163610.00,176786.00,188991.00,203828.00,210841.00,.
"......Aglipay",1.00,2.00,3.00,4.00,5.00,6.00,.
`;
const KNOWN = { 2000: 148575, 2010: 176786, 2015: 188991, 2020: 203828, 2024: 210841 };

describe("yearbookPopulation (2007 census)", () => {
  it("reads the province row at depth 4 only and returns 2007", () => {
    expect(yearbookPopulation(YB, "Quirino", KNOWN)).toBe(163610);
  });
  it("fails if the province row is missing or duplicated", () => {
    expect(() => yearbookPopulation(YB.replace('"....Quirino"', '"....Nowhere"'), "Quirino", KNOWN)).toThrow(/exactly once.*found 0/);
    expect(() => yearbookPopulation(YB + '"....Quirino",1.00,1.00,1.00,1.00,1.00,1.00,.\n', "Quirino", KNOWN)).toThrow(/exactly once.*found 2/);
  });
  it("fails, printing both values, when a year differs from the figure already imported", () => {
    expect(() => yearbookPopulation(YB.replace("176786.00", "176787.00"), "Quirino", KNOWN)).toThrow(/2010.*176787.*176786/);
  });
  it("fails when the 2007 value is not an integer or a column is missing", () => {
    expect(() => yearbookPopulation(YB.replace("163610.00", "163610.50"), "Quirino", KNOWN)).toThrow(/2007.*integer/);
    expect(() => yearbookPopulation(YB.replace("163610.00", ".."), "Quirino", KNOWN)).toThrow(/2007/);
    expect(() => yearbookPopulation(YB.replace("Population 2007", "Pop 2007"), "Quirino", KNOWN)).toThrow(/Population 2007/);
  });
});

describe("2007 census in the repository", () => {
  const rows = () => parseCsv(readFileSync("data/observations.csv", "utf8"), { columns: true }) as Record<string, string>[];
  it("has exactly one 2007 population, for the province, from the yearbook source", () => {
    const r = rows().filter((x) => x.indicator === "population" && x.year === "2007");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ place: "quirino", source: "psa-openstat-yearbook-2007", value: "163610" });
  });
  it("has a source row mentioning 1 August 2007", () => {
    const s = parseCsv(readFileSync("data/sources.csv", "utf8"), { columns: true }) as Record<string, string>[];
    const y = s.find((x) => x.id === "psa-openstat-yearbook-2007")!;
    expect(y.name).toMatch(/1 August 2007/);
    expect(y.short_name).toBe("PSA Statistical Yearbook, 2007 census");
    expect(y.licence).toBe("No licence stated by PSA; attributed to PSA");
    expect(y.url).toBe("https://openstat.psa.gov.ph/");
  });
});

// ---- barangays ----
import { barangaysByTown, checkBarangays } from "../scripts/openstat-parse";

// Both towns have a "San Antonio"; the other province's barangay must not leak in.
const BRGY = `"Geographic Location","Total Population","Household Population","Number of Households"
"....Quirino",100,98,30
"......Aglipay",60,59,18
"........San Antonio",25,25,8
"........San Leonardo (Pob.)",35,34,10
"......Cabarroguis",40,39,12
"........San Antonio",15,15,5
"........Zamora",25,24,7
"....Isabela",5,5,2
"......Alicia",5,5,2
"........Zamora",5,5,2
`;

describe("barangaysByTown", () => {
  it("puts each barangay under the town row above it, even when two towns share a name", () => {
    const rows = parseTable(BRGY);
    const groups = barangaysByTown(rows, findOnce(rows, "Quirino", 4));
    expect(groups.map((g) => [g.town.name, g.barangays.map((b) => [b.name, b.values["Total Population"]])])).toEqual([
      ["Aglipay", [["San Antonio", 25], ["San Leonardo (Pob.)", 35]]],
      ["Cabarroguis", [["San Antonio", 15], ["Zamora", 25]]],
    ]);
  });
  it("throws on a barangay row with no town above it", () => {
    const rows = parseTable(`"G","Total Population"\n"....Quirino",1\n"........Zamora",1\n`);
    expect(() => barangaysByTown(rows, 0)).toThrow(/Zamora.*no town/);
  });
});

describe("checkBarangays", () => {
  const groups = (csv = BRGY) => {
    const rows = parseTable(csv);
    return barangaysByTown(rows, findOnce(rows, "Quirino", 4));
  };
  it("passes when the count and both sums are right", () => {
    expect(() => checkBarangays(groups(), 4)).not.toThrow();
  });
  it("throws on a wrong total, naming each town's count", () => {
    expect(() => checkBarangays(groups(), 132)).toThrow(/found 4.*expected 132.*Aglipay 2.*Cabarroguis 2/);
  });
  it("throws when a town's population is off by one", () => {
    const g = groups(BRGY.replace('"........Zamora",25,24,7', '"........Zamora",26,24,7'));
    expect(() => checkBarangays(g, 4)).toThrow(/Cabarroguis.*Total Population.*41.*40/);
  });
  it("throws when a town's households are off by one", () => {
    const g = groups(BRGY.replace('"........San Antonio",25,25,8', '"........San Antonio",25,25,7'));
    expect(() => checkBarangays(g, 4)).toThrow(/Aglipay.*Number of Households.*17.*18/);
  });
  it("throws when two barangays in one town make the same URL part", () => {
    const g = groups(BRGY.replace('"........Zamora",25,24,7', '"........San  Antonio.",25,24,7'));
    expect(() => checkBarangays(g, 4)).toThrow(/Cabarroguis.*san-antonio/);
  });
});

describe("barangays in the repository", () => {
  const read = (f: string) => parseCsv(readFileSync(`data/${f}`, "utf8"), { columns: true }) as Record<string, string>[];
  it("has all 132, with the published count per town", () => {
    const counts: Record<string, number> = {};
    for (const p of read("places.csv").filter((p) => p.type === "barangay")) counts[p.parent] = (counts[p.parent] ?? 0) + 1;
    expect(counts).toEqual({ aglipay: 25, cabarroguis: 17, diffun: 33, maddela: 32, nagtipunan: 16, saguday: 9 });
  });
  it("gives each barangay a PSGC code inside its town's code", () => {
    const places = read("places.csv");
    for (const p of places.filter((p) => p.type === "barangay")) {
      const town = places.find((t) => t.id === p.parent)!;
      expect(p.psgc, p.id).toMatch(/^\d{10}$/);
      expect(p.psgc.slice(0, 7), p.id).toBe(town.psgc.slice(0, 7));
    }
  });
  it("has 2024 population and households for each, adding up to the town", () => {
    const places = read("places.csv");
    const obs = read("observations.csv");
    for (const town of places.filter((p) => p.type === "municipality")) {
      for (const ind of ["population", "households"]) {
        const of = (id: string) => obs.filter((o) => o.place === id && o.indicator === ind && o.year === "2024");
        let sum = 0;
        for (const b of places.filter((p) => p.parent === town.id)) {
          const r = of(b.id);
          expect(r, `${b.id} ${ind}`).toHaveLength(1);
          expect(r[0].source).toBe("psa-openstat-popcen-2024");
          sum += Number(r[0].value);
        }
        expect(sum, `${town.id} ${ind}`).toBe(Number(of(town.id)[0].value));
      }
    }
  });
});

// ---- 2020 population matched by PSGC code ----
import { matchByPsgc } from "../scripts/openstat-parse";

describe("matchByPsgc", () => {
  const places = [
    { id: "aglipay", name: "Aglipay", type: "municipality", psgc: "0205701000", parent: "quirino" },
    { id: "aglipay-san-antonio", name: "San Antonio", type: "barangay", psgc: "0205701001", parent: "aglipay" },
    { id: "diffun", name: "Diffun", type: "municipality", psgc: "0205703000", parent: "quirino" },
  ];
  it("gives a row the id of the place with the same code, whatever its name", () => {
    const r = matchByPsgc([{ code: "0205701001", name: "Renamed Barangay" }], places);
    expect(r.matched.map((m) => [m.id, m.item.name])).toEqual([["aglipay-san-antonio", "Renamed Barangay"]]);
    expect(r.unmatched).toEqual([]);
  });
  it("reports a row with no matching code, even when its name matches a place", () => {
    const r = matchByPsgc([{ code: "0205799999", name: "Diffun" }], places);
    expect(r.matched).toEqual([]);
    expect(r.unmatched).toEqual([{ code: "0205799999", name: "Diffun" }]);
  });
});

describe("2020 town counts (land table column)", () => {
  const T = `"Geographic Location","2020 Population"\n"....Quirino",30\n"......Aglipay",10\n"......Diffun",20\n`;
  it("six towns must add up to the province", () => {
    const rows = parseTable(T, { decimals: true });
    const prov = rows[findOnce(rows, "Quirino", 4)];
    expect(() => checkSum("2020 Population", prov, childrenOf(rows, 0).towns)).not.toThrow();
    expect(() => checkSum("2020 Population", { ...prov, values: { "2020 Population": 31 } }, childrenOf(rows, 0).towns)).toThrow(/town sum 30 != province 31/);
  });
});

describe("town population 2020 in the repository", () => {
  const read = (f: string) => parseCsv(readFileSync(`data/${f}`, "utf8"), { columns: true }) as Record<string, string>[];
  it("has all six towns, adding up to the province's 203,828", () => {
    const places = read("places.csv");
    const obs = read("observations.csv").filter((o) => o.indicator === "population" && o.year === "2020");
    const towns = places.filter((p) => p.type === "municipality");
    expect(towns).toHaveLength(6);
    let sum = 0;
    for (const t of towns) {
      const r = obs.filter((o) => o.place === t.id);
      expect(r, t.id).toHaveLength(1);
      expect(r[0].source).toBe("psa-openstat-town-pop-2020");
      sum += Number(r[0].value);
    }
    expect(sum).toBe(203828);
    expect(obs.find((o) => o.place === "quirino")!.value).toBe("203828");
  });
});
