// Pure helpers for the Copernicus DEM elevation import. No network, no files.
export const SRC_ELEVATION = "copernicus-dem-30m";

export type Grid = { west: number; north: number; pixel: number; width: number; height: number; values: ArrayLike<number> };
export type Stats = { lowest: number; average: number; highest: number; pixels: number };

const isNoData = (v: number) => !Number.isFinite(v) || v === -32768;

// Even-odd ray casting over every ring together: the outer ring minus its holes.
function inside(x: number, y: number, rings: number[][][]): boolean {
  let odd = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
}

export function polygonStats(grid: Grid, rings: number[][][]): Stats {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const ring of rings) for (const [x, y] of ring) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const c0 = Math.max(0, Math.floor((minX - grid.west) / grid.pixel));
  const c1 = Math.min(grid.width - 1, Math.floor((maxX - grid.west) / grid.pixel));
  const r0 = Math.max(0, Math.floor((grid.north - maxY) / grid.pixel));
  const r1 = Math.min(grid.height - 1, Math.floor((grid.north - minY) / grid.pixel));
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0;
  for (let r = r0; r <= r1; r++) {
    const y = grid.north - (r + 0.5) * grid.pixel;
    for (let c = c0; c <= c1; c++) {
      const v = grid.values[r * grid.width + c];
      if (isNoData(v)) continue;
      if (!inside(grid.west + (c + 0.5) * grid.pixel, y, rings)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      sum += v;
      n++;
    }
  }
  if (n === 0) throw new Error("The polygon covers no elevation pixel with data");
  return { lowest: Math.round(lo), average: Math.round(sum / n), highest: Math.round(hi), pixels: n };
}

export function combineStats(parts: Stats[]): Stats {
  const pixels = parts.reduce((a, p) => a + p.pixels, 0);
  if (!parts.length || pixels === 0) throw new Error("Nothing to combine");
  return {
    lowest: Math.min(...parts.map((p) => p.lowest)),
    highest: Math.max(...parts.map((p) => p.highest)),
    average: Math.round(parts.reduce((a, p) => a + p.average * p.pixels, 0) / pixels),
    pixels,
  };
}

export function checkStats(town: Stats): void {
  if (town.pixels < 1000) throw new Error(`Only ${town.pixels} elevation pixels (need at least 1000)`);
  if (!(town.lowest <= town.average && town.average <= town.highest)) {
    throw new Error(`Average ${town.average} m is not between lowest ${town.lowest} m and highest ${town.highest} m`);
  }
}
