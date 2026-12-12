import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkStories, loadStories, loadStoriesOrEmpty, type Story } from "../src/lib/stories";
import { loadData, validate } from "../src/lib/data";

const IMAGES = ["place-a"];
const SOURCES = ["s1"];
const S = (over: Partial<Story> = {}): Story => ({
  id: "a", title: "One", text: "Something.", image: "place-a", source: "s1", source_url: "https://example.org/a", ...over,
});
const check = (ss: Story[]) => checkStories(ss, IMAGES, SOURCES).join("\n");

describe("checkStories", () => {
  it("accepts a valid story", () => {
    expect(checkStories([S()], IMAGES, SOURCES)).toEqual([]);
  });
  it("rejects an empty field, naming it", () => {
    for (const f of ["id", "title", "text", "image", "source", "source_url"] as const) {
      expect(check([S({ [f]: " " })]), f).toMatch(new RegExp(`row 1: ${f} is empty`));
    }
  });
  it("rejects an unknown image id", () => {
    expect(check([S({ image: "zzz" })])).toMatch(/unknown image "zzz"/);
  });
  it("rejects an unknown source id", () => {
    expect(check([S({ source: "zzz" })])).toMatch(/unknown source "zzz"/);
  });
  it("rejects a duplicate id", () => {
    expect(check([S(), S({ title: "Two" })])).toMatch(/row 2: duplicate id "a"/);
  });
});

describe("loadStories", () => {
  it("keeps quoted commas and quotes, with a BOM", () => {
    const dir = mkdtempSync(join(tmpdir(), "stories-"));
    writeFileSync(join(dir, "stories.csv"), '﻿id,title,text,image,source,source_url\r\na,"A, B","He said ""yes"".",place-a,s1,https://example.org\r\n', "utf8");
    const [s] = loadStories(dir);
    expect(s.title).toBe("A, B");
    expect(s.text).toBe('He said "yes".');
  });
  it("is empty when the file is missing", () => {
    expect(loadStoriesOrEmpty(mkdtempSync(join(tmpdir(), "stories-none-")))).toEqual([]);
  });
});

describe("real data", () => {
  const ss = loadStories("data");
  const ds = loadData("data");
  it("has three to five valid stories, each with a source row and a photo row", () => {
    expect(ss.length).toBeGreaterThanOrEqual(3);
    expect(ss.length).toBeLessThanOrEqual(5);
    expect(checkStories(ss, ds.images.map((i) => i.id), ds.sources.map((s) => s.id))).toEqual([]);
    expect(validate("data")).toEqual([]);
  });
  it("uses two or three sentences per story and a source URL on the source's own site", () => {
    for (const s of ss) {
      const sentences = s.text.split(/(?<=[.!?])\s+/).length;
      expect(sentences, s.id).toBeGreaterThanOrEqual(2);
      expect(sentences, s.id).toBeLessThanOrEqual(3);
      expect(new URL(s.source_url).hostname, s.id).toBe(new URL(ds.sources.find((x) => x.id === s.source)!.url).hostname);
    }
  });
  it("never uses the letters 'official'", () => {
    expect(JSON.stringify(ss).toLowerCase()).not.toContain("official");
    const used = new Set(ss.flatMap((s) => [s.source, s.image]));
    const rows = [...ds.sources, ...ds.images].filter((r) => used.has(r.id));
    expect(JSON.stringify(rows).toLowerCase()).not.toContain("official");
  });
});

describe("validate() and stories.csv", () => {
  const make = (file: string | null) => {
    const dir = mkdtempSync(join(tmpdir(), "stories-data-"));
    for (const f of ["places", "indicators", "sources", "images", "observations", "glossary", "documents"]) {
      cpSync(`tests/fixtures/valid/${f}.csv`, join(dir, `${f}.csv`));
    }
    cpSync("tests/fixtures/valid/last-checked.txt", join(dir, "last-checked.txt"));
    if (file !== null) writeFileSync(join(dir, "stories.csv"), file);
    return dir;
  };
  it("reports a problem in the file", () => {
    const errs = validate(make("id,title,text,image,source,source_url\na,T,X,nope,nope,https://example.org\n")).join("\n");
    expect(errs).toMatch(/stories\.csv.*unknown image "nope"/);
    expect(errs).toMatch(/stories\.csv.*unknown source "nope"/);
  });
  it("stops when the file is missing from the folder named as the real one", () => {
    const dir = make(null);
    expect(validate(dir, undefined, dir).join("\n")).toMatch(/stories\.csv: file is missing/);
  });
  it("passes a fixture folder without the file", () => {
    expect(validate(make(null))).toEqual([]);
  });
});
