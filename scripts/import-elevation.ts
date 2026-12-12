// Fills elevation (lowest, average, highest) per town and for the province from the Copernicus DEM GLO-30
// tiles. Tiles are 13-48 MB each: they download into the git-ignored .cache/dem folder and are never committed.
// Re-runnable: it replaces only its own rows.
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fromFile } from "geotiff";
import { parse } from "csv-parse/sync";
import { loadData, provinceOf } from "../src/lib/data";
import { mergeRows, mergeSources, toCsv, type Row } from "./openstat-parse";
import { SRC_ELEVATION, polygonStats, combineStats, checkStats, type Grid, type Stats } from "./elevation";

const CACHE = ".cache/dem";
const BASE = "https://copernicus-dem-30m.s3.amazonaws.com";
const PAGE = "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM";
const LICENCE =
  "Free licence under the Copernicus DEM terms; produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved";
const TOWNS = ["aglipay", "cabarroguis", "diffun", "maddela", "nagtipunan", "saguday"];
// Mosaic covering the municipal bounding box (lon 121.28-122.06, lat 15.93-16.64) on the tiles' 1/3600 degree grid.
const PIXEL = 1 / 3600;
const WEST = 121.27, EAST = 122.07, SOUTH = 15.92, NORTH = 16.65;
const TILES = [{ lat: 15, lon: 121 }, { lat: 15, lon: 122 }, { lat: 16, lon: 121 }, { lat: 16, lon: 122 }];

const readCsv = (file: string): Row[] =>
  parse(readFileSync(`data/${file}`, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true });

const tileName = (t: { lat: number; lon: number }) => {
  const n = `Copernicus_DSM_COG_10_N${String(t.lat).padStart(2, "0")}_00_E${String(t.lon).padStart(3, "0")}_00_DEM`;
  return { name: n, url: `${BASE}/${n}/${n}.tif`, file: `${CACHE}/${n}.tif` };
};

async function download(url: string, file: string): Promise<"ok" | "missing"> {
  if (existsSync(file)) return "ok";
  const res = await fetch(url);
  if (res.status === 404 || res.status === 403) return "missing";
  if (!res.ok || !res.body) throw new Error(`Download of ${url} failed: HTTP ${res.status}`);
  const expected = Number(res.headers.get("content-length"));
  const part = `${file}.part`;
  await pipeline(Readable.fromWeb(res.body as any), createWriteStream(part));
  if (expected && statSync(part).size !== expected) throw new Error(`Download of ${url} is incomplete`);
  renameSync(part, file);
  return "ok";
}

function townRings(): Map<string, number[][][]> {
  const g = JSON.parse(readFileSync("public/geo/quirino-municipalities.geojson", "utf8"));
  const out = new Map<string, number[][][]>();
  for (const f of g.features) {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    out.set(f.properties.id, polys.flat());
  }
  for (const t of TOWNS) if (!out.has(t)) throw new Error(`No polygon for ${t}`);
  return out;
}

async function buildMosaic(towns: Map<string, number[][][]>): Promise<Grid> {
  const width = Math.round((EAST - WEST) / PIXEL), height = Math.round((NORTH - SOUTH) / PIXEL);
  const values = new Float32Array(width * height).fill(NaN);
  mkdirSync(CACHE, { recursive: true });
  for (const t of TILES) {
    const { name, url, file } = tileName(t);
    if ((await download(url, file)) === "missing") {
      // Ocean tiles are not in the set. That is fine only if no town polygon can reach this tile.
      const hit = [...towns.values()].some((rings) => rings.some((r) => r.some(([x, y]) => x >= t.lon && x <= t.lon + 1 && y >= t.lat && y <= t.lat + 1)));
      if (hit) throw new Error(`Tile ${name} is missing but a town polygon overlaps it`);
      console.log(`Tile ${name} not in the set; no town overlaps it, treated as no data`);
      continue;
    }
    const tiff = await fromFile(file);
    const img = await tiff.getImage();
    const [minx, , , maxy] = img.getBoundingBox();
    if (Math.abs(img.getWidth() * PIXEL - 1) > 1e-9 || Math.abs(minx - t.lon) > 1e-9 || Math.abs(maxy - (t.lat + 1)) > 1e-9) {
      throw new Error(`Tile ${name} is not the expected 3600 x 3600 one-degree grid`);
    }
    // Mosaic pixels covered by this tile, in tile pixel coordinates.
    const x0 = Math.max(0, Math.round((WEST - t.lon) / PIXEL)), x1 = Math.min(img.getWidth(), Math.round((EAST - t.lon) / PIXEL));
    const y0 = Math.max(0, Math.round((t.lat + 1 - NORTH) / PIXEL)), y1 = Math.min(img.getHeight(), Math.round((t.lat + 1 - SOUTH) / PIXEL));
    if (x1 <= x0 || y1 <= y0) continue;
    const r: any = await img.readRasters({ window: [x0, y0, x1, y1], samples: [0], interleave: true });
    const w = x1 - x0;
    const mx = Math.round((t.lon + x0 * PIXEL - WEST) / PIXEL), my = Math.round((NORTH - (t.lat + 1 - y0 * PIXEL)) / PIXEL);
    for (let row = 0; row < y1 - y0; row++) {
      for (let col = 0; col < w; col++) values[(my + row) * width + mx + col] = r[row * w + col];
    }
    console.log(`Read ${name}`);
  }
  return { west: WEST, north: NORTH, pixel: PIXEL, width, height, values };
}

async function main() {
  const towns = townRings();
  const grid = await buildMosaic(towns);
  const perTown = new Map<string, Stats>();
  for (const id of TOWNS) {
    const s = polygonStats(grid, towns.get(id)!);
    checkStats(s);
    perTown.set(id, s);
  }
  const province = combineStats([...perTown.values()]);
  const topTown = Math.max(...[...perTown.values()].map((s) => s.highest));
  if (province.highest !== topTown) throw new Error(`Province highest ${province.highest} m is not the highest town (${topTown} m)`);

  const prov = provinceOf(loadData());
  const year = String(new Date().getFullYear());
  const rows: Row[] = [];
  const add = (place: string, s: Stats) => {
    for (const [indicator, v] of [["elevation_lowest_m", s.lowest], ["elevation_average_m", s.average], ["elevation_highest_m", s.highest]] as const) {
      rows.push({ place, indicator, year, value: String(v), source: SRC_ELEVATION, licence: LICENCE });
      console.log(`${place} ${indicator} ${v}`);
    }
  };
  for (const id of TOWNS) add(id, perTown.get(id)!);
  add(prov.id, province);

  const source: Row = {
    id: SRC_ELEVATION,
    name: "Copernicus DEM GLO-30, a 30 metre satellite elevation model, summarised for each town by this site using its own simplified municipal boundaries, so values near the edges can differ a little from the government's own",
    url: PAGE,
    licence: LICENCE,
    short_name: "Copernicus DEM",
  };
  const own = new Set([SRC_ELEVATION]);
  writeFileSync("data/observations.csv", toCsv(["place", "indicator", "year", "value", "source", "licence"], mergeRows(readCsv("observations.csv"), rows, own)));
  writeFileSync("data/sources.csv", toCsv(["id", "name", "url", "licence", "short_name"], mergeSources(readCsv("sources.csv"), [source], own)));
  console.log(`Wrote ${rows.length} elevation observations for ${year}.`);
}

main().catch((e) => {
  console.error(`import-elevation FAILED: ${(e as Error).message}`);
  process.exit(1);
});
