import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { OSM_KINDS, overpassQuery, countElements, overpassProblem, loadOsmNames, checkOsmNames, isOwnOsmRead, osmCountsNote, OSM_OWN_URL } from "../src/lib/osm";

describe("OSM kinds", () => {
  it("lists exactly the 8 infrastructure osm_ indicators", () => {
    const rows = parse(readFileSync("data/indicators.csv", "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[];
    const ids = rows.filter((r) => r.id.startsWith("osm_") && r.category === "infrastructure").map((r) => r.id).sort();
    expect(OSM_KINDS.map((k) => k.indicator).sort()).toEqual(ids);
    expect(ids).toHaveLength(8);
  });
});

describe("overpassQuery", () => {
  it("contains every tag of the kind and the area id", () => {
    for (const k of OSM_KINDS) {
      const q = overpassQuery(k, 3600123456);
      expect(q).toContain("3600123456");
      for (const t of k.tags) {
        const [key, value] = t.split("=");
        expect(q).toContain(`["${key}"="${value}"]`);
      }
    }
  });
});

describe("countElements", () => {
  it("counts an element once even if it matches two tags", () => {
    const json = { elements: [
      { type: "node", id: 1, tags: { amenity: "bus_station", public_transport: "station", name: "Terminal A" } },
      { type: "node", id: 1, tags: { amenity: "bus_station", public_transport: "station", name: "Terminal A" } },
      { type: "way", id: 1, tags: { amenity: "bus_station" } },
    ] };
    const r = countElements(json);
    expect(r.count).toBe(2);
    expect(r.names).toEqual(["Terminal A"]);
  });
});

describe("osm names file", () => {
  it("is empty when the file is absent", () => {
    expect(loadOsmNames("tests/fixtures/empty")).toEqual([]);
  });
  it("reports an unknown kind, an unknown source and an empty name", () => {
    const errs = checkOsmNames(
      [
        { kind: "osm_schools", name: "X", source: "osm-1" },
        { kind: "osm_parks", name: "Y", source: "nope" },
        { kind: "osm_parks", name: " ", source: "osm-1" },
      ],
      new Set(["osm-1"]),
      new Set(["osm_parks", "osm_stations_terminals"]),
    );
    expect(errs.some((e) => e.includes("osm_schools"))).toBe(true);
    expect(errs.some((e) => e.includes("nope"))).toBe(true);
    expect(errs.some((e) => /empty name/.test(e))).toBe(true);
    expect(errs).toHaveLength(3);
  });
  it("accepts good rows", () => {
    expect(checkOsmNames([{ kind: "osm_parks", name: "Y", source: "osm-1" }], new Set(["osm-1"]), new Set(["osm_parks"]))).toEqual([]);
  });
});

describe("overpassProblem", () => {
  const ok = { osm3s: { copyright: "x" }, elements: [] };
  it("accepts a normal answer, even with zero elements", () => {
    expect(overpassProblem(ok)).toBeNull();
  });
  it("reports a timed out, error or out of memory remark", () => {
    expect(overpassProblem({ ...ok, remark: "runtime error: Query timed out in \"query\" at line 1" })).not.toBeNull();
    expect(overpassProblem({ ...ok, remark: "runtime error: Query ran out of memory" })).not.toBeNull();
    expect(overpassProblem({ ...ok, remark: "Something ERROR happened" })).not.toBeNull();
  });
  it("reports a missing osm3s or elements, or a non-object", () => {
    expect(overpassProblem({ elements: [] })).not.toBeNull();
    expect(overpassProblem({ osm3s: {} })).not.toBeNull();
    expect(overpassProblem(null)).not.toBeNull();
    expect(overpassProblem("x")).not.toBeNull();
  });
});

describe("own read or scene.ph fallback", () => {
  const label = (i: string) => i.replace("osm_", "");
  it("tells our own Overpass source from the fallback by its url", () => {
    expect(isOwnOsmRead({ url: OSM_OWN_URL })).toBe(true);
    expect(isOwnOsmRead({ url: "https://scene.ph/atlas/quirino" })).toBe(false);
    expect(isOwnOsmRead(undefined)).toBe(false);
  });
  it("our own read lists the tags, the fallback does not", () => {
    const own = osmCountsNote(true, OSM_KINDS.slice(0, 2), label);
    expect(own).toContain("Tags counted:");
    expect(own).toContain("amenity=townhall");
    const fb = osmCountsNote(false, OSM_KINDS, label);
    expect(fb).not.toMatch(/Tags counted|amenity=|leisure=/);
    expect(fb).toContain("has not checked them");
  });
  it("the importer writes a source row that counts as our own", () => {
    expect(readFileSync("scripts/import-osm.ts", "utf8")).toContain("url: OSM_OWN_URL");
  });
});
