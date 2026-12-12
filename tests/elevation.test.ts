import { describe, expect, it } from "vitest";
import { polygonStats, combineStats, checkStats, type Grid } from "../scripts/elevation";

// 4x4 grid, pixel 1, north-west corner at (0, 4). Rows run north to south.
const grid: Grid = {
  west: 0, north: 4, pixel: 1, width: 4, height: 4,
  values: [
    1, 2, 3, 4,
    5, 10, 20, 8,
    9, 30, 40, 12,
    13, 14, NaN, 16,
  ],
};
const square = (x0: number, y0: number, x1: number, y1: number) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];

describe("polygonStats", () => {
  it("summarises the middle 2x2 cells", () => {
    expect(polygonStats(grid, square(1, 1, 3, 3))).toEqual({ lowest: 10, average: 25, highest: 40, pixels: 4 });
  });
  it("excludes the pixels inside a hole", () => {
    const rings = [...square(0, 0, 4, 4), ...square(1, 1, 3, 3)];
    const s = polygonStats(grid, rings);
    expect(s.pixels).toBe(11); // 16 - 4 hole - 1 nodata
    expect(s.lowest).toBe(1);
    expect(s.highest).toBe(16);
  });
  it("excludes nodata (NaN and -32768)", () => {
    const g: Grid = { ...grid, values: [-32768, 2, 3, 4, ...Array(12).fill(7)] };
    const s = polygonStats(g, square(0, 0, 4, 4));
    expect(s.pixels).toBe(15);
    expect(s.lowest).toBe(2);
  });
  it("throws when no pixel centre is inside", () => {
    expect(() => polygonStats(grid, square(0.6, 0.6, 0.9, 0.9))).toThrow(/pixel/);
    expect(() => polygonStats(grid, square(2, 0, 3, 1))).toThrow(/pixel/); // only nodata inside
  });
});

describe("combineStats", () => {
  it("takes min, max, weighted mean and total pixels", () => {
    const s = combineStats([
      { lowest: 5, average: 10, highest: 20, pixels: 1000 },
      { lowest: 2, average: 40, highest: 90, pixels: 3000 },
    ]);
    expect(s).toEqual({ lowest: 2, average: 33, highest: 90, pixels: 4000 });
  });
});

describe("checkStats", () => {
  const ok = { lowest: 5, average: 50, highest: 100, pixels: 1000 };
  it("accepts a sound town", () => expect(() => checkStats(ok)).not.toThrow());
  it("throws for 999 pixels", () => expect(() => checkStats({ ...ok, pixels: 999 })).toThrow());
  it("throws when the average is above the highest", () => expect(() => checkStats({ ...ok, average: 101 })).toThrow());
  it("throws when the average is below the lowest", () => expect(() => checkStats({ ...ok, average: 4 })).toThrow());
});
