// Builds public/geo/quirino-municipalities.geojson from geoBoundaries (gbOpen, PHL, ADM3).
// Usage: node scripts/build-boundaries.mjs [output.geojson]
// Metadata URL: https://www.geoboundaries.org/api/current/gbOpen/PHL/ADM3/
// The metadata names the geometry file (simplifiedGeometryGeoJSON), the licence, the year and the sources.
// The script fails if a field is missing, or if the licence or year differ from data/sources.csv.
// Match rule: feature shapeName equals the place name in data/places.csv (exact).
// Only precision is reduced (4 decimal places); no vertex is drawn or edited by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const META_URL = "https://www.geoboundaries.org/api/current/gbOpen/PHL/ADM3/";
const SOURCE_ID = "geoboundaries-phl-adm3";
const output = process.argv[2] ?? "public/geo/quirino-municipalities.geojson";
const fail = (m) => {
  console.error(`build-boundaries: ${m}`);
  process.exit(1);
};
const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) fail(`${url} returned ${r.status}`);
  return r;
};

const meta = await (await get(META_URL)).json();
for (const f of ["boundaryLicense", "boundaryYear", "boundarySource", "sourceDataUpdateDate", "buildDate", "simplifiedGeometryGeoJSON"]) {
  if (!meta[f]) fail(`metadata field "${f}" is missing`);
}
console.log(`licence: ${meta.boundaryLicense}`);
console.log(`boundary year: ${meta.boundaryYear}`);
console.log(`source data updated: ${meta.sourceDataUpdateDate}; build: ${meta.buildDate}`);
console.log(`sources: ${meta.boundarySource}`);

const sources = parse(readFileSync("data/sources.csv", "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });
const row = sources.find((s) => s.id === SOURCE_ID);
if (!row) fail(`data/sources.csv has no row "${SOURCE_ID}"`);
if (!meta.boundaryLicense.includes(row.licence)) fail(`licence "${row.licence}" in sources.csv is not in "${meta.boundaryLicense}"`);
if (!row.name.includes(`(${meta.boundaryYear})`)) fail(`sources.csv name "${row.name}" does not show year ${meta.boundaryYear}`);

const places = Object.fromEntries(
  parse(readFileSync("data/places.csv", "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true })
    .filter((p) => p.type === "municipality")
    .map((p) => [p.name, p.id]),
);
const round = (c) => (typeof c[0] === "number" ? c.map((n) => Math.round(n * 1e4) / 1e4) : c.map(round));
const src = await (await get(meta.simplifiedGeometryGeoJSON)).json();
const features = src.features
  .filter((f) => places[f.properties.shapeName])
  .map((f) => ({
    type: "Feature",
    properties: { id: places[f.properties.shapeName], name: f.properties.shapeName },
    geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
  }));
if (features.length !== Object.keys(places).length) fail(`expected ${Object.keys(places).length} municipalities, found ${features.length}`);
const text = JSON.stringify({ type: "FeatureCollection", features });
writeFileSync(output, text);
console.log(`wrote ${output}: ${features.length} features, ${text.length} bytes`);
