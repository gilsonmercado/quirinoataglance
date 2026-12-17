import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLandFeatures, featuresOf, loadLandFeatures, type LandFeature } from "../src/lib/land";
import { loadData } from "../src/lib/data";

const row = (o: Partial<LandFeature>): LandFeature => ({ kind: "river", name: "X River", value: 10, whole: 20, note: "", source: "s", ...o });
const ids = new Set(["s"]);

describe("loadLandFeatures", () => {
  it("reads a CRLF file with typed rows and null for empty numbers", () => {
    const f = join(mkdtempSync(join(tmpdir(), "land-")), "land-features.csv");
    writeFileSync(f, "kind,name,value,whole,note,source\r\nriver,A River,12.5,30,,s\r\npeak,Mount B,,,\"no height, yet\",s\r\n");
    const rows = loadLandFeatures(f);
    expect(rows).toEqual([
      { kind: "river", name: "A River", value: 12.5, whole: 30, note: "", source: "s" },
      { kind: "peak", name: "Mount B", value: null, whole: null, note: "no height, yet", source: "s" },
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
    expect(checkLandFeatures([row({ source: "nope" })], ids).join()).toMatch(/unknown source "nope"/);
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
