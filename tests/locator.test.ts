import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { locatorPaths, pathBox, pathRings } from "../src/lib/locator";
import { loadData } from "../src/lib/data";
import { barangaysOf } from "../src/lib/barangays";

type Pt = [number, number];
const square = (x: number, y: number, side: number): Pt[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
  [x, y],
];
const feature = (id: string, ring: Pt[]) => ({
  type: "Feature" as const,
  properties: { id },
  geometry: { type: "Polygon" as const, coordinates: [ring] },
});
// "south" and "north" are one degree squares; "speck" is far too small to survive rounding.
const geo = {
  type: "FeatureCollection" as const,
  features: [
    feature("south", square(121, 0, 1)),
    feature("north", square(121, 1, 1)),
    feature("speck", square(121.5, 1.5, 0.0001)),
  ],
};
const distinct = (ring: Pt[]) => new Set(ring.map((p) => p.join(","))).size;

describe("locatorPaths", () => {
  it("writes integer path data and a viewBox that keeps the aspect ratio", () => {
    const r = locatorPaths(geo, "north");
    for (const d of [r.here, r.others]) {
      expect(d).toMatch(/^[Mlz0-9 -]+$/);
    }
    const [, , w, h] = r.viewBox.split(" ").map(Number);
    expect(h).toBeGreaterThan(w); // one degree wide, two degrees tall
    expect(w / h).toBeCloseTo(0.5, 1);
  });

  it("draws the highlighted shape apart from all the others, which are one string", () => {
    const r = locatorPaths(geo, "north");
    expect(pathRings(r.here)).toHaveLength(1);
    expect(pathRings(r.others)).toHaveLength(2);
    expect(r.others).not.toContain(r.here);
  });

  it("puts north at the top", () => {
    expect(pathBox(locatorPaths(geo, "north").here).maxY).toBeLessThanOrEqual(
      pathBox(locatorPaths(geo, "south").here).minY,
    );
  });

  it("shrinks longitude by the cosine of the middle latitude", () => {
    const far = { type: "FeatureCollection" as const, features: [feature("a", square(121, 59.5, 1))] };
    const box = pathBox(locatorPaths(far, "a").here);
    expect((box.maxX - box.minX) / (box.maxY - box.minY)).toBeCloseTo(0.5, 1);
  });

  it("honours the size argument", () => {
    expect(pathBox(locatorPaths(geo, "south", 40).here).maxY).toBe(40);
  });

  it("keeps a tiny polygon as at least three distinct points", () => {
    const [ring] = pathRings(locatorPaths(geo, "speck").here);
    expect(distinct(ring)).toBeGreaterThanOrEqual(3);
  });

  it("removes consecutive duplicate points", () => {
    const crowded: Pt[] = [[121, 0], [121.0001, 0], [121.0002, 0], [122, 0], [122, 1], [121, 1], [121, 0]];
    const g = { type: "FeatureCollection" as const, features: [feature("a", crowded)] };
    expect(pathRings(locatorPaths(g, "a").here)[0]).toHaveLength(4);
  });

  it("throws when the id is not in the file", () => {
    expect(() => locatorPaths(geo, "nowhere")).toThrow(/nowhere/);
  });

  it("every one of the 132 real barangays gets a drawable shape", () => {
    const data = loadData("data");
    let drawn = 0;
    for (const town of data.places.filter((p) => p.type === "municipality")) {
      const file = JSON.parse(readFileSync(`public/geo/barangays/${town.id}.geojson`, "utf8"));
      for (const b of barangaysOf(data, town.id)) {
        const rings = pathRings(locatorPaths(file, b.id).here);
        expect(rings.length, b.id).toBeGreaterThan(0);
        for (const ring of rings) expect(distinct(ring), b.id).toBeGreaterThanOrEqual(3);
        drawn++;
      }
    }
    expect(drawn).toBe(132);
  });
});
