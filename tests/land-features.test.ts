import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLandFeatures, featuresOf, loadLandFeatures, type LandFeature } from "../src/lib/land";
import { loadData } from "../src/lib/data";

const row = (o: Partial<LandFeature>): LandFeature => ({ kind: "river", name: "X River", value: 10, whole: 20, note: "", sources: ["s"], ...o });
const ids = new Set(["s"]);

describe("loadLandFeatures", () => {
  it("reads a CRLF file with typed rows and null for empty numbers", () => {
    const f = join(mkdtempSync(join(tmpdir(), "land-")), "land-features.csv");
    writeFileSync(f, "kind,name,value,whole,note,source\r\nriver,A River,12.5,30,,s\r\npeak,Mount B,,,\"no height, yet\",s\r\n");
    const rows = loadLandFeatures(f);
    expect(rows).toEqual([
      { kind: "river", name: "A River", value: 12.5, whole: 30, note: "", sources: ["s"] },
      { kind: "peak", name: "Mount B", value: null, whole: null, note: "no height, yet", sources: ["s"] },
    ]);
  });
  it("gives no rows when the file is missing", () => {
    expect(loadLandFeatures(join(tmpdir(), "no-such-land.csv"))).toEqual([]);
  });
});

describe("checkLandFeatures", () => {
  it("accepts good rows", () => expect(checkLandFeatures([row({})], ids)).toEqual([]));
  it("reports an unknown kind", () => {
    expect(checkLandFeatures([row({ kind: "lake" as never })], ids).join()).toMatch(/unknown kind "lake"/);
  });
  it("reports an unknown source", () => {
    expect(checkLandFeatures([row({ sources: ["nope"] })], ids).join()).toMatch(/unknown source "nope"/);
  });
  it("accepts several sources, and names the one that is unknown", () => {
    expect(checkLandFeatures([row({ sources: ["s", "s"] })], ids)).toEqual([]);
    expect(checkLandFeatures([row({ sources: ["s", "nope"] })], ids).join()).toMatch(/unknown source "nope"/);
  });
  it("reports a row with no source", () => {
    expect(checkLandFeatures([row({ sources: [] })], ids).join()).toMatch(/no source/);
  });
  it("needs the base row for a second whole length or a whole area", () => {
    expect(checkLandFeatures([row({ kind: "river_whole_alt", name: "Other River" })], ids).join()).toMatch(/no river row/);
    expect(checkLandFeatures([row({}), row({ kind: "river_whole_alt" })], ids)).toEqual([]);
    expect(checkLandFeatures([row({ kind: "protected_area_whole", name: "P" })], ids).join()).toMatch(/no protected_area row/);
  });
  it("reads several sources from one cell", () => {
    const f = join(mkdtempSync(join(tmpdir(), "land-")), "land-features.csv");
    writeFileSync(f, "kind,name,value,whole,note,source\r\npeak,Mount B,1,,,a;b\r\n");
    expect(loadLandFeatures(f)[0].sources).toEqual(["a", "b"]);
  });
  it("reports a negative or non-numeric value", () => {
    expect(checkLandFeatures([row({ value: -1 })], ids)).toHaveLength(1);
    expect(checkLandFeatures([row({ value: NaN })], ids)).toHaveLength(1);
  });
  it("reports a river whose whole length is less than the length inside", () => {
    expect(checkLandFeatures([row({ value: 50, whole: 40 })], ids).join()).toMatch(/whole length/);
  });
});

describe("featuresOf", () => {
  const rows = [
    row({ name: "Short", value: 5 }),
    row({ name: "Unknown", value: null, whole: null }),
    row({ name: "Long", value: 90 }),
    row({ name: "Mid", value: 40 }),
    row({ kind: "peak", name: "Peak", value: 1000, whole: null }),
  ];
  it("returns the n longest rivers", () => {
    expect(featuresOf(rows, "river", 2).map((r) => r.name)).toEqual(["Long", "Mid"]);
  });
  it("puts a river without a value last", () => {
    expect(featuresOf(rows, "river").map((r) => r.name)).toEqual(["Long", "Mid", "Short", "Unknown"]);
  });
});

describe("real data/land-features.csv", () => {
  it("passes the check with the real source ids", () => {
    const sources = new Set(loadData("data").sources.map((s) => s.id));
    const rows = loadLandFeatures("data/land-features.csv");
    expect(rows.length).toBeGreaterThan(0);
    expect(checkLandFeatures(rows, sources)).toEqual([]);
  });
});

describe("more featuresOf and loading cases", () => {
  const peaks = [
    row({ kind: "peak", name: "Low", value: 500, whole: null }),
    row({ kind: "peak", name: "NoHeight", value: null, whole: null }),
    row({ kind: "peak", name: "High", value: 1800, whole: null }),
    row({ kind: "peak", name: "Mid", value: 1000, whole: null }),
  ];
  it("sorts peaks by height with unknown heights last", () => {
    expect(featuresOf(peaks, "peak").map((r) => r.name)).toEqual(["High", "Mid", "Low", "NoHeight"]);
  });
  it("limits peaks to n", () => {
    expect(featuresOf(peaks, "peak", 2).map((r) => r.name)).toEqual(["High", "Mid"]);
  });
  it("keeps file order for other kinds", () => {
    const rows = [
      row({ kind: "protected_area", name: "B", value: 1 }),
      row({ kind: "protected_area", name: "A", value: 9 }),
      row({ kind: "protected_area", name: "C", value: null }),
    ];
    expect(featuresOf(rows, "protected_area").map((r) => r.name)).toEqual(["B", "A", "C"]);
  });
  it("keeps file order for equal values", () => {
    const rows = [row({ name: "First", value: 5 }), row({ name: "Second", value: 5 })];
    expect(featuresOf(rows, "river").map((r) => r.name)).toEqual(["First", "Second"]);
  });
  it("reports text in value, loaded through a file", () => {
    const f = join(mkdtempSync(join(tmpdir(), "land-")), "land-features.csv");
    writeFileSync(f, "kind,name,value,whole,note,source\r\nriver,A River,abc,,,s\r\n");
    expect(checkLandFeatures(loadLandFeatures(f), ids).join()).toMatch(/value must be a number/);
  });
});
