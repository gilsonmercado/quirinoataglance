import { existsSync, readFileSync } from "node:fs";

export interface TownShape { id: string; name: string; d: string; labelX: number; labelY: number }

type Ring = number[][];
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Reads the municipality GeoJSON and projects it to a 0-100 wide viewBox (height from the bounding box). [] if absent. */
export function loadTownShapes(file: string): TownShape[] {
  if (!existsSync(file)) return [];
  let features: any[];
  try {
    features = JSON.parse(readFileSync(file, "utf8")).features ?? [];
  } catch {
    return [];
  }
  const polys = features.map((f) => {
    const g = f?.geometry;
    const list: Ring[][] = g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
    return { id: String(f?.properties?.id ?? ""), name: String(f?.properties?.name ?? ""), list };
  }).filter((p) => p.id && p.list.length > 0);
  if (polys.length === 0) return [];

  const pts = polys.flatMap((p) => p.list.flatMap((poly) => poly.flatMap((ring) => ring)));
  const minLon = Math.min(...pts.map((p) => p[0]));
  const maxLon = Math.max(...pts.map((p) => p[0]));
  const minLat = Math.min(...pts.map((p) => p[1]));
  const maxLat = Math.max(...pts.map((p) => p[1]));
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const scale = 100 / Math.max((maxLon - minLon) * k, 1e-9);
  const px = (lon: number) => r1((lon - minLon) * k * scale);
  const py = (lat: number) => r1((maxLat - lat) * scale);

  return polys.map((p) => {
    const d = p.list
      .flatMap((poly) => poly.map((ring) => "M" + ring.map(([lon, lat]) => `${px(lon)} ${py(lat)}`).join("L") + "Z"))
      .join("");
    // Label at the area centroid of the largest outer ring.
    let best = { area: -1, cx: 0, cy: 0 };
    for (const poly of p.list) {
      const ring = poly[0];
      let a = 0, cx = 0, cy = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        const [x0, y0] = [px(ring[i][0]), py(ring[i][1])];
        const [x1, y1] = [px(ring[i + 1][0]), py(ring[i + 1][1])];
        const cr = x0 * y1 - x1 * y0;
        a += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
      }
      const area = Math.abs(a / 2);
      if (area > best.area && a !== 0) best = { area, cx: cx / (3 * a), cy: cy / (3 * a) };
    }
    return { id: p.id, name: p.name, d, labelX: r1(best.cx), labelY: r1(best.cy) };
  });
}

/** Height of the viewBox that fits the shapes (all coordinates are already in 0-100 x 0-H). */
export function viewHeight(shapes: TownShape[]): number {
  let h = 0;
  for (const s of shapes) for (const m of s.d.matchAll(/[ML]?\s*-?[\d.]+ (-?[\d.]+)/g)) h = Math.max(h, Number(m[1]));
  return Math.ceil(h * 10) / 10 + 0.1;
}

const sig2 = (n: number) => (n === 0 ? 0 : Number(n.toPrecision(2)));

/** Class boundaries (steps - 1 of them, ascending, rounded to two significant figures) at even quantiles. */
export function breaks(values: number[], steps = 4): number[] {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0 || steps < 2) return [];
  const out: number[] = [];
  for (let i = 1; i < steps; i++) {
    const pos = (i / steps) * (v.length - 1);
    const lo = Math.floor(pos);
    const q = v[lo] + (v[Math.min(lo + 1, v.length - 1)] - v[lo]) * (pos - lo);
    out.push(sig2(q));
  }
  return out.map((b, i) => (i > 0 ? Math.max(b, out[i - 1]) : b));
}

/** 1-based class of a value for the given boundaries. */
export function stepOf(value: number, bounds: number[]): number {
  return bounds.filter((b) => value >= b).length + 1;
}
