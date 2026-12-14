import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLeaders, leaderOf, loadLeaders, type Leader } from "../src/lib/officials";
import { loadData, validate } from "../src/lib/data";

const TOWNS = ["aglipay", "cabarroguis"];
const PLACES = new Set(["quirino", ...TOWNS]);
const SOURCES = new Set(["s1"]);
const L = (place: string, office: string, over: Partial<Leader> = {}): Leader => ({
  place, office, name: "A B", party: "X", source: "s1", as_of: "2026-12-12", ...over,
});
const good = (): Leader[] => [
  L("quirino", "governor"), L("quirino", "vice-governor"), L("quirino", "representative"),
  ...TOWNS.flatMap((t) => [L(t, "mayor"), L(t, "vice-mayor")]),
];
const check = (ls: Leader[]) => checkLeaders(ls, PLACES, TOWNS, SOURCES).join("\n");

describe("checkLeaders", () => {
  it("accepts a complete valid set", () => {
    expect(checkLeaders(good(), PLACES, TOWNS, SOURCES)).toEqual([]);
  });
  it("rejects an unknown place", () => {
    expect(check([...good(), L("nowhere", "mayor")])).toMatch(/unknown place "nowhere"/);
  });
  it("rejects an unknown source", () => {
    expect(check([...good(), L("aglipay", "governor", { source: "zzz" })])).toMatch(/unknown source "zzz"/);
  });
  it("rejects mayor on the province", () => {
    expect(check([...good(), L("quirino", "mayor")])).toMatch(/office "mayor" is not allowed for "quirino"/);
  });
  it("rejects governor on a town", () => {
    expect(check([...good(), L("aglipay", "governor")])).toMatch(/office "governor" is not allowed for "aglipay"/);
  });
  it("rejects a blank name", () => {
    const ls = good();
    ls[0] = L("quirino", "governor", { name: " " });
    expect(check(ls)).toMatch(/name is empty/);
  });
  it("rejects a bad or empty as_of", () => {
    const a = good();
    a[0] = L("quirino", "governor", { as_of: "tomorrow" });
    expect(check(a)).toMatch(/as_of/);
    const b = good();
    b[0] = L("quirino", "governor", { as_of: "" });
    expect(check(b)).toMatch(/as_of/);
    const c = good();
    c[0] = L("quirino", "governor", { as_of: "2026-02-30" });
    expect(check(c)).toMatch(/as_of/);
  });
  it("requires mayor and vice-mayor in every town", () => {
    const ls = good().filter((l) => !(l.place === "aglipay" && l.office === "vice-mayor"));
    expect(check(ls)).toMatch(/"aglipay" has no vice-mayor/);
  });
  it("requires governor and vice-governor for the province", () => {
    const ls = good().filter((l) => l.office !== "vice-governor");
    expect(check(ls)).toMatch(/"quirino" has no vice-governor/);
  });
  it("rejects a duplicate place and office", () => {
    expect(check([...good(), L("aglipay", "mayor")])).toMatch(/duplicate.*aglipay.*mayor/);
  });
});

describe("leaderOf", () => {
  it("finds a leader or returns undefined", () => {
    expect(leaderOf(good(), "aglipay", "mayor")?.place).toBe("aglipay");
    expect(leaderOf(good(), "aglipay", "governor")).toBeUndefined();
  });
});

describe("loadLeaders", () => {
  it("keeps a quoted comma and an accent intact, with a BOM", () => {
    const dir = mkdtempSync(join(tmpdir(), "leaders-"));
    writeFileSync(join(dir, "officials.csv"), '﻿place,office,name,party,source,as_of\r\naglipay,mayor,"Peña, Jr.",IND,s1,2026-12-12\r\n', "utf8");
    const [l] = loadLeaders(dir);
    expect(l.name).toBe("Peña, Jr.");
    expect(l.place).toBe("aglipay");
  });
});

describe("real data", () => {
  const dir = "data";
  const ls = loadLeaders(dir);
  it("has 3 province rows and 12 town rows, all valid", () => {
    expect(existsSync("data/officials.csv")).toBe(true);
    expect(ls.filter((l) => l.place === "quirino")).toHaveLength(3);
    expect(ls.filter((l) => l.place !== "quirino")).toHaveLength(12);
    const ds = loadData(dir);
    const towns = ds.places.filter((p) => p.type === "municipality").map((p) => p.id);
    expect(checkLeaders(ls, new Set(ds.places.map((p) => p.id)), towns, new Set(ds.sources.map((s) => s.id)))).toEqual([]);
    expect(validate(dir)).toEqual([]);
  });
  it("never uses the letters 'official'", () => {
    expect(JSON.stringify(ls).toLowerCase()).not.toContain("official");
    expect(JSON.stringify(loadData(dir).sources).toLowerCase()).not.toContain("official");
  });
  it("matches the spec names", () => {
    const nm = (p: string, o: string) => { const l = leaderOf(ls, p, o)!; return `${l.name} (${l.party})`; };
    // Governor since 17 September 2026 (Manila Bulletin, 18 September 2026), after Dakila Cua died.
    expect(nm("quirino", "governor")).toBe("Julius Caesar S. Vaquilar (PFP)");
    expect(leaderOf(ls, "quirino", "vice-governor")!.name).toBe("Lilybeth H. Yogyog");
    expect(nm("maddela", "vice-mayor")).toBe("Junjun Salvador (IND)");
  });
});

describe("validate() reads officials.csv", () => {
  it("reports a leaders problem from the data folder check", () => {
    const dir = mkdtempSync(join(tmpdir(), "leaders-data-"));
    for (const f of ["places", "indicators", "sources", "images", "observations", "glossary", "documents"]) {
      cpSync(`tests/fixtures/valid/${f}.csv`, join(dir, `${f}.csv`));
    }
    cpSync("tests/fixtures/valid/last-checked.txt", join(dir, "last-checked.txt"));
    writeFileSync(join(dir, "officials.csv"), "place,office,name,party,source,as_of\ntesttown,mayor,A,X,src1,2026-12-12\n");
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/officials\.csv.*"testtown" has no vice-mayor/);
    expect(errs).toMatch(/officials\.csv.*"quirino" has no governor/);
  });
});

describe("validate() on the real data folder", () => {
  const make = (withFile: boolean) => {
    const dir = mkdtempSync(join(tmpdir(), "leaders-real-"));
    for (const f of ["places", "indicators", "sources", "images", "observations", "glossary", "documents"]) {
      cpSync(`tests/fixtures/valid/${f}.csv`, join(dir, `${f}.csv`));
    }
    cpSync("tests/fixtures/valid/last-checked.txt", join(dir, "last-checked.txt"));
    if (withFile) writeFileSync(join(dir, "officials.csv"), "place,office,name,party,source,as_of\n");
    return dir;
  };
  it("stops when the file is missing from the folder named as the real one", () => {
    const dir = make(false);
    expect(validate(dir, undefined, dir).join("\n")).toMatch(/officials\.csv: file is missing/);
  });
  it("passes a fixture folder without the file", () => {
    expect(validate(make(false))).toEqual([]);
  });
  it("the real data folder has the file", () => {
    expect(validate("data")).toEqual([]);
  });
});
