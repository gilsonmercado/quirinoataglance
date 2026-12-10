// Turns a town's boundary file into SVG path data for the small "where it is" drawing.
// Done at build time, so the page needs no script. Coordinates are whole units, north up.

type Point = [number, number];
export type FeatureCollection = {
  type: string;
  features: {
    type: string;
    properties: { id: string };
    geometry: { type: string; coordinates: unknown };
  }[];
};
type Feature = FeatureCollection["features"][number];

const ringsOf = ({ geometry: g }: Feature): Point[][] =>
  g.type === "Polygon" ? (g.coordinates as Point[][]) : (g.coordinates as Point[][][]).flat();

const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];
const distinct = (ring: Point[]) => new Set(ring.map((p) => p.join(" "))).size;

// True when b lies on the straight way from a to c, so leaving it out changes nothing.
const between = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - b[1]) === (b[1] - a[1]) * (c[0] - b[0]) &&
  (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0;

function tidy(ring: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of ring) {
    if (out.length && same(p, out.at(-1)!)) continue;
    if (out.length > 1 && between(out.at(-2)!, out.at(-1)!, p)) out.pop();
    out.push(p);
  }
  // The path is closed with "z", so the repeated last point is not needed.
  if (out.length > 1 && same(out[0], out.at(-1)!)) out.pop();
  return out;
}

// "M3 4l1 0-1 1z": one move, then steps relative to the previous point (shorter, and compresses well).
function toPath(ring: Point[]): string {
  const steps = ring.slice(1).flatMap((p, i) => [p[0] - ring[i][0], p[1] - ring[i][1]]);
  return `M${ring[0][0]} ${ring[0][1]}l${steps.join(" ").replaceAll(" -", "-")}z`;
}

/** The rings of path data written by locatorPaths, as absolute points. */
export function pathRings(d: string): Point[][] {
  return [...d.matchAll(/M([^z]*)z/g)].map(([, body]) => {
    const n = body.match(/-?\d+/g)!.map(Number);
    const ring: Point[] = [[n[0], n[1]]];
    for (let i = 2; i < n.length; i += 2) {
      const [x, y] = ring.at(-1)!;
      ring.push([x + n[i], y + n[i + 1]]);
    }
    return ring;
  });
}

export function pathBox(d: string): { minX: number; minY: number; maxX: number; maxY: number } {
  const points = pathRings(d).flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** `size` is the length of the drawing's longer side in units; smaller means coarser and lighter. */
export function locatorPaths(
  geo: FeatureCollection,
  highlightId: string,
  size = 100,
): { viewBox: string; others: string; here: string } {
  if (!geo.features.some((f) => f.properties.id === highlightId)) {
    throw new Error(`locatorPaths: no boundary with id "${highlightId}"`);
  }
  const all = geo.features.flatMap(ringsOf).flat();
  const lons = all.map((p) => p[0]);
  const lats = all.map((p) => p[1]);
  const [west, east] = [Math.min(...lons), Math.max(...lons)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  // A degree of longitude is shorter than a degree of latitude away from the equator.
  const squeeze = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = size / Math.max((east - west) * squeeze, north - south);
  const x = (lon: number) => Math.round((lon - west) * squeeze * scale);
  const y = (lat: number) => Math.round((north - lat) * scale);

  const pathsOf = (f: Feature): string => {
    const raw = ringsOf(f).map((ring) => ring.map(([lon, lat]): Point => [x(lon), y(lat)]));
    const drawable = raw.map(tidy).filter((ring) => distinct(ring) >= 3);
    if (drawable.length) return drawable.map(toPath).join("");
    // Smaller than the grid can show: stand in a one-unit triangle where it is.
    const [px, py] = raw[0][0];
    return toPath([
      [px, py],
      [px + 1, py],
      [px, py + 1],
    ]);
  };

  const paths = (here: boolean) =>
    geo.features
      .filter((f) => (f.properties.id === highlightId) === here)
      .map(pathsOf)
      .join("");

  return { viewBox: `0 0 ${x(east)} ${y(south)}`, others: paths(false), here: paths(true) };
}
