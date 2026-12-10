// Builds public/geo/barangays/<town-id>.geojson from the OCHA COD-AB level-4 (barangay) boundaries.
// Usage: node scripts/build-barangay-boundaries.mjs <path to phl_admin4.geojson> [output directory]
// Dataset: https://data.humdata.org/dataset/cod-ab-phl ("Philippines - Subnational Administrative Boundaries",
// from NAMRIA and PSA). The input is the level-4 member of its phl_admin_boundaries.geojson.zip resource,
// about 205 MB with one feature per line. Do not commit it.
// Match rule: feature adm4_srcid is "PH" followed by the barangay's psgc in data/places.csv. Names are never matched.
// The geometry is simplified (Douglas-Peucker) and rounded to 4 decimal places; no vertex is drawn or edited by hand.
// A border between two barangays is simplified once and used by both, so neighbours keep fitting together.
// The script fails if a barangay has no feature or two, or if a ring has fewer than 4 points. A ring that would
// collapse when simplified keeps all its points instead.
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { gzipSync } from "node:zlib";
import { parse } from "csv-parse/sync";

const SOURCE_ID = "ocha-cod-ab-phl";
const TOLERANCE = 0.0006; // degrees, about 65 m
const [input, outDir = "public/geo/barangays"] = process.argv.slice(2);
const fail = (m) => {
  console.error(`build-barangay-boundaries: ${m}`);
  process.exit(1);
};
if (!input) fail("usage: node scripts/build-barangay-boundaries.mjs <path to phl_admin4.geojson> [output directory]");

const csv = (file) => parse(readFileSync(file, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });
if (!csv("data/sources.csv").some((s) => s.id === SOURCE_ID)) fail(`data/sources.csv has no row "${SOURCE_ID}"`);
const places = csv("data/places.csv");
const barangays = places.filter((p) => p.type === "barangay");
const wanted = new Map(barangays.map((p) => [`PH${p.psgc}`, p]));

// Read the features that are wanted, one line at a time.
const geometries = new Map(); // place id -> { type, polygons }
for await (const line of createInterface({ input: createReadStream(input), crlfDelay: Infinity })) {
  const code = /"adm4_srcid"\s*:\s*"([^"]*)"/.exec(line)?.[1];
  const place = wanted.get(code);
  if (!place) continue;
  const { geometry } = JSON.parse(line.trim().replace(/,$/, ""));
  if (geometries.has(place.id)) fail(`two features have the code ${code} (${place.id})`);
  if (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon") fail(`${place.id}: unexpected geometry ${geometry.type}`);
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  geometries.set(place.id, { type: geometry.type, polygons });
}
const missing = barangays.filter((p) => !geometries.has(p.id));
if (missing.length) fail(`no feature for ${missing.length} barangays: ${missing.map((p) => `${p.id} (PH${p.psgc})`).join(", ")}`);

// A junction is a point where borders meet: it is joined to more than two other points.
const key = (p) => `${p[0]},${p[1]}`;
const joined = new Map();
const join = (a, b) => joined.set(key(a), (joined.get(key(a)) ?? new Set()).add(key(b)));
for (const { polygons } of geometries.values()) {
  for (const ring of polygons.flat()) {
    for (let i = 1; i < ring.length; i++) {
      join(ring[i - 1], ring[i]);
      join(ring[i], ring[i - 1]);
    }
  }
}

// Cuts a ring into arcs that run from junction to junction. A ring with no junction is cut in two
// at points that do not depend on where it happens to start.
function arcsOf(ring) {
  const open = ring.slice(0, -1); // without the repeated closing point
  let cuts = open.flatMap((p, i) => (joined.get(key(p)).size > 2 ? [i] : []));
  if (cuts.length === 0) {
    const first = open.reduce((best, p, i) => (key(p) < key(open[best]) ? i : best), 0);
    const far = (p) => Math.hypot(p[0] - open[first][0], p[1] - open[first][1]);
    const opposite = open.reduce((best, p, i) => (far(p) > far(open[best]) ? i : best), 0);
    cuts = [first, opposite].sort((a, b) => a - b);
  }
  return cuts.map((from, n) => {
    const to = cuts[n + 1] ?? cuts[0] + open.length;
    return Array.from({ length: to - from + 1 }, (_, i) => open[(from + i) % open.length]);
  });
}

function distanceToSegment([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

function douglasPeucker(points) {
  if (points.length < 3) return points;
  let far = 0;
  let max = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points.at(-1));
    if (d > max) [far, max] = [i, d];
  }
  if (max <= TOLERANCE) return [points[0], points.at(-1)];
  return [...douglasPeucker(points.slice(0, far + 1)).slice(0, -1), ...douglasPeucker(points.slice(far))];
}

// The two neighbours walk a shared border in opposite directions; both must get the same result.
const forward = (arc) => arc.map(key).join(" ");
const backward = (arc) => forward([...arc].reverse());
const arcKey = (arc) => (forward(arc) < backward(arc) ? forward(arc) : backward(arc));
const keptWhole = new Set(); // arcs of rings that would collapse
function simplifyArc(arc) {
  if (keptWhole.has(arcKey(arc))) return arc;
  const reversed = backward(arc) < forward(arc);
  const result = douglasPeucker(reversed ? [...arc].reverse() : arc);
  return reversed ? result.reverse() : result;
}

const round = (p) => p.map((n) => Math.round(n * 1e4) / 1e4);
function buildRing(arcs) {
  const points = arcs.flatMap((arc) => arc.slice(0, -1)).map(round);
  const distinct = points.filter((p, i) => i === 0 || key(p) !== key(points[i - 1]));
  if (distinct.length > 1 && key(distinct[0]) === key(distinct.at(-1))) distinct.pop();
  return [...distinct, distinct[0]];
}

// Find the rings that collapse and keep their borders whole, until none is left. This is done
// before any output is built, so a neighbour sharing such a border gets the same points.
const allRings = [...geometries].flatMap(([id, g]) => g.polygons.flat().map((ring) => ({ id, arcs: arcsOf(ring) })));
for (let changed = true; changed; ) {
  changed = false;
  for (const { id, arcs } of allRings) {
    if (buildRing(arcs.map(simplifyArc)).length >= 4) continue;
    if (arcs.every((arc) => keptWhole.has(arcKey(arc)))) fail(`${id}: a ring has fewer than 4 points even unsimplified`);
    arcs.forEach((arc) => keptWhole.add(arcKey(arc)));
    console.log(`${id}: a small ring is kept unsimplified`);
    changed = true;
  }
}

mkdirSync(outDir, { recursive: true });
for (const town of places.filter((p) => p.type === "municipality")) {
  const features = barangays
    .filter((p) => p.parent === town.id)
    .map(({ id, name }) => {
      const { type, polygons } = geometries.get(id);
      const simple = polygons.map((polygon) => polygon.map((ring) => buildRing(arcsOf(ring).map(simplifyArc))));
      return {
        type: "Feature",
        properties: { id, name },
        geometry: { type, coordinates: type === "Polygon" ? simple[0] : simple },
      };
    });
  const text = JSON.stringify({ type: "FeatureCollection", features });
  const file = `${outDir}/${town.id}.geojson`;
  writeFileSync(file, text);
  console.log(`wrote ${file}: ${features.length} features, ${text.length} bytes, ${gzipSync(text).length} gzip`);
}
