// Extracts the six Quirino municipalities from a downloaded geoBoundaries PHL ADM3 file.
// Usage: node scripts/build-boundaries.mjs <input.geojson> <output.geojson>
// Match rule: feature properties.shapeName equals the place name in data/places.csv (exact).
// Only precision is reduced (4 decimal places); no vertex is drawn or edited by hand.
import { readFileSync, writeFileSync } from "node:fs";
const [input, output] = process.argv.slice(2);
const places = { Aglipay: "aglipay", Cabarroguis: "cabarroguis", Diffun: "diffun", Maddela: "maddela", Nagtipunan: "nagtipunan", Saguday: "saguday" };
const round = (c) => (typeof c[0] === "number" ? c.map((n) => Math.round(n * 1e4) / 1e4) : c.map(round));
const src = JSON.parse(readFileSync(input, "utf8"));
const features = src.features
  .filter((f) => places[f.properties.shapeName])
  .map((f) => ({
    type: "Feature",
    properties: { id: places[f.properties.shapeName], name: f.properties.shapeName },
    geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
  }));
if (features.length !== 6) throw new Error(`expected 6 municipalities, found ${features.length}`);
writeFileSync(output, JSON.stringify({ type: "FeatureCollection", features }));
