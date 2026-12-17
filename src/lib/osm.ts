// Public places counted from OpenStreetMap (ODbL, © OpenStreetMap contributors).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";

export type OsmKind = { indicator: string; tags: string[] };

export const OSM_KINDS: OsmKind[] = [
  { indicator: "osm_government_offices", tags: ["amenity=townhall", "office=government"] },
  { indicator: "osm_hospitals", tags: ["amenity=hospital"] },
  { indicator: "osm_health_centres", tags: ["amenity=clinic", "healthcare=centre"] },
  { indicator: "osm_schools", tags: ["amenity=school"] },
  { indicator: "osm_places_of_worship", tags: ["amenity=place_of_worship"] },
  { indicator: "osm_markets", tags: ["amenity=marketplace"] },
  { indicator: "osm_stations_terminals", tags: ["amenity=bus_station", "public_transport=station"] },
  { indicator: "osm_parks", tags: ["leisure=park"] },
];

// Kinds whose names are listed on the page.
export const OSM_NAMED_KINDS = ["osm_stations_terminals", "osm_parks"];

// areaId is the Overpass area id: 3600000000 plus the OpenStreetMap relation id.
export function overpassQuery(kind: OsmKind, areaId: number): string {
  const parts = kind.tags.map((t) => {
    const i = t.indexOf("=");
    return `nwr["${t.slice(0, i)}"="${t.slice(i + 1)}"](area.a);`;
  });
  return `[out:json][timeout:60];area(${areaId})->.a;(${parts.join("")});out tags;`;
}

// Each element counts once (by type and id) even if it matches two tags. Names come back sorted, unnamed ones are only counted.
export function countElements(json: unknown): { count: number; names: string[] } {
  const els = ((json as { elements?: { type?: string; id?: number; tags?: Record<string, string> }[] })?.elements ?? []);
  const seen = new Set<string>();
  const names = new Set<string>();
  for (const e of els) {
    seen.add(`${e.type}/${e.id}`);
    const n = e.tags?.name?.trim();
    if (n) names.add(n);
  }
  return { count: seen.size, names: [...names].sort((a, b) => a.localeCompare(b)) };
}

export type OsmName = { kind: string; name: string; source: string };

export function loadOsmNames(dir: string): OsmName[] {
  const f = join(dir, "osm-names.csv");
  if (!existsSync(f)) return [];
  return parse(readFileSync(f, "utf8"), { columns: true, skip_empty_lines: true, trim: true, bom: true }) as OsmName[];
}

export function checkOsmNames(rows: OsmName[], sourceIds: Set<string>, kinds: Set<string>): string[] {
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const where = `osm-names.csv row ${i + 1}`;
    if (!kinds.has(r.kind)) errors.push(`${where}: unknown kind "${r.kind}"`);
    if (!sourceIds.has(r.source)) errors.push(`${where}: unknown source "${r.source}"`);
    if (!(r.name ?? "").trim()) errors.push(`${where}: empty name`);
  });
  return errors;
}

// Overpass can answer HTTP 200 with a remark such as "runtime error: Query timed out" and empty or partial elements.
export function overpassProblem(json: unknown): string | null {
  if (!json || typeof json !== "object") return "the answer is not a JSON object";
  const j = json as { remark?: unknown; osm3s?: unknown; elements?: unknown };
  if (typeof j.remark === "string" && /error|timed out|out of memory/i.test(j.remark)) return `Overpass remark: ${j.remark}`;
  if (!j.osm3s) return "the answer has no osm3s block";
  if (!Array.isArray(j.elements)) return "the answer has no elements list";
  return null;
}

// The source row written by our own Overpass import points here. The fallback row (counts taken from scene.ph while
// Overpass refused this network) points at scene.ph instead, so the url, not the id, tells the two apart: both ids
// look like osm-<date>. A row we cannot find counts as not ours.
export const OSM_OWN_URL = "https://www.openstreetmap.org/copyright";
export function isOwnOsmRead(source: { url?: string } | undefined | null): boolean {
  return source?.url === OSM_OWN_URL;
}

// The sentence after the "what is mapped" caveat. The tag list is ours, so it is shown only for counts from our own
// read; counts taken from scene.ph were made with tags we do not know, and the list would claim too much.
export function osmCountsNote(own: boolean, kinds: OsmKind[], label: (indicator: string) => string): string {
  if (own) return `Tags counted: ${kinds.map((k) => `${label(k.indicator)} (${k.tags.join(", ")})`).join("; ")}.`;
  return "The counts are scene.ph's tally of the features on OpenStreetMap on that date. This site has not checked them against OpenStreetMap itself, and does not know which tags were counted.";
}
