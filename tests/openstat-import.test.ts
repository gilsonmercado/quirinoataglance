import { describe, expect, it } from "vitest";
import {
  parseTable,
  findOnce,
  childrenOf,
  checkTownSum,
  codeIndex,
  mergeRows,
  toCsv,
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
