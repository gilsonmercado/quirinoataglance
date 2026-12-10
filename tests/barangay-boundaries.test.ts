import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { barangaysOf } from "../src/lib/barangays";
import { loadData } from "../src/lib/data";

const DIR = "public/geo/barangays";
const ds = loadData("data");
const TOWNS = ds.places.filter((p) => p.type === "municipality").map((p) => p.id).sort();

type Ring = [number, number][];
type Feature = {
  type: string;
  properties: { id: string; name: string };
  geometry: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
};
const read = (town: string): { type: string; features: Feature[] } =>
  JSON.parse(readFileSync(`${DIR}/${town}.geojson`, "utf8"));
const ringsOf = ({ geometry: g }: Feature): Ring[] => (g.type === "Polygon" ? g.coordinates : g.coordinates.flat());

describe("barangay boundary files", () => {
  it("there is one file for each of the six towns and nothing else", () => {
    expect(TOWNS).toHaveLength(6);
    expect(existsSync(DIR)).toBe(true);
    expect(readdirSync(DIR).sort()).toEqual(TOWNS.map((t) => `${t}.geojson`));
  });

  for (const town of TOWNS) {
    describe(town, () => {
      it("has exactly the town's barangays, with ids and names from places.csv", () => {
        const g = read(town);
        expect(g.type).toBe("FeatureCollection");
        expect(g.features.map((f) => f.type)).toEqual(g.features.map(() => "Feature"));
        const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
        expect(g.features.map((f) => f.properties).sort(byId)).toEqual(
          barangaysOf(ds, town).map(({ id, name }) => ({ id, name })).sort(byId),
        );
      });

      it("has closed rings of at least 4 points", () => {
        for (const f of read(town).features) {
          expect(["Polygon", "MultiPolygon"]).toContain(f.geometry.type);
          const rings = ringsOf(f);
          expect(rings.length, f.properties.id).toBeGreaterThan(0);
          for (const r of rings) {
            expect(r.length, f.properties.id).toBeGreaterThanOrEqual(4);
            expect(r.at(-1), f.properties.id).toEqual(r[0]);
          }
        }
      });

      it("stays inside the area around Quirino", () => {
        const outside = read(town)
          .features.flatMap(ringsOf)
          .flat()
          .filter(([lon, lat]) => !(lon >= 121.0 && lon <= 122.4 && lat >= 15.9 && lat <= 16.8));
        expect(outside).toEqual([]);
      });

      it("is at most 10 KB gzip", () => {
        expect(gzipSync(readFileSync(`${DIR}/${town}.geojson`)).length).toBeLessThanOrEqual(10 * 1024);
      });
    });
  }

  it("has its source in sources.csv with its licence", () => {
    const source = ds.sources.find((s) => s.id === "ocha-cod-ab-phl");
    expect(source?.licence).toBe("CC BY-IGO");
    expect(source?.url).toBe("https://data.humdata.org/dataset/cod-ab-phl");
  });
});
