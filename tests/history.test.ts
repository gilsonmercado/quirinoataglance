import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkHistory, loadHistory, loadHistoryOrEmpty, type HistoryEntry } from "../src/lib/history";
import { loadData, validate } from "../src/lib/data";

const SOURCES = ["s1"];
const H = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  kind: "event", date: "1966-06-18", title: "One", text: "Something.", source: "s1", ...over,
});
const good = (): HistoryEntry[] => [H(), H({ kind: "culture", date: "Every 10 September", title: "Two" })];
const check = (es: HistoryEntry[]) => checkHistory(es, SOURCES).join("\n");

describe("checkHistory", () => {
  it("accepts a valid pair of entries", () => {
    expect(checkHistory(good(), SOURCES)).toEqual([]);
  });
  it("rejects empty text", () => {
    expect(check([H({ text: " " })])).toMatch(/text is empty/);
  });
  it("rejects a kind other than event or culture", () => {
    expect(check([H({ kind: "other" as HistoryEntry["kind"] })])).toMatch(/kind "other"/);
  });
  it("rejects an unknown source", () => {
    expect(check([H({ source: "zzz" })])).toMatch(/unknown source "zzz"/);
  });
  it("rejects an event date that is not a real date", () => {
    expect(check([H({ date: "1966-02-30" })])).toMatch(/date "1966-02-30"/);
    expect(check([H({ date: "June 1966" })])).toMatch(/date "June 1966"/);
  });
  it("lets a culture date be free text", () => {
    expect(check([H({ kind: "culture", date: "Every 10 September" })])).toBe("");
  });
  it("rejects a duplicate title", () => {
    expect(check([H(), H({ date: "1969-06-21" })])).toMatch(/duplicate title "One"/);
  });
});

describe("loadHistory", () => {
  it("keeps quoted commas and quotes, with a BOM", () => {
    const dir = mkdtempSync(join(tmpdir(), "history-"));
    writeFileSync(join(dir, "history.csv"), '﻿kind,date,title,text,source\r\nevent,1966-06-18,"A, B","He said ""yes"".",s1\r\n', "utf8");
    const [e] = loadHistory(dir);
    expect(e.title).toBe("A, B");
    expect(e.text).toBe('He said "yes".');
  });
  it("is empty when the file is missing", () => {
    expect(loadHistoryOrEmpty(mkdtempSync(join(tmpdir(), "history-none-")))).toEqual([]);
  });
});

describe("real data", () => {
  const es = loadHistory("data");
  it("has the four events in order and three culture entries, all valid", () => {
    expect(es.filter((e) => e.kind === "event").map((e) => e.date)).toEqual(["1966-06-18", "1969-06-21", "1971-09-10", "1983-02-25"]);
    expect(es.filter((e) => e.kind === "culture")).toHaveLength(3);
    expect(checkHistory(es, loadData("data").sources.map((s) => s.id))).toEqual([]);
    expect(validate("data")).toEqual([]);
  });
  it("never uses the letters 'official'", () => {
    expect(JSON.stringify(es).toLowerCase()).not.toContain("official");
    expect(JSON.stringify(loadData("data").sources).toLowerCase()).not.toContain("official");
  });
});

describe("validate() and history.csv", () => {
  const make = (file: string | null) => {
    const dir = mkdtempSync(join(tmpdir(), "history-data-"));
    for (const f of ["places", "indicators", "sources", "images", "observations", "glossary", "documents"]) {
      cpSync(`tests/fixtures/valid/${f}.csv`, join(dir, `${f}.csv`));
    }
    cpSync("tests/fixtures/valid/last-checked.txt", join(dir, "last-checked.txt"));
    if (file !== null) writeFileSync(join(dir, "history.csv"), file);
    return dir;
  };
  it("reports a problem in the file", () => {
    const dir = make("kind,date,title,text,source\nevent,1966-02-30,T,X,nope\n");
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/history\.csv.*unknown source "nope"/);
    expect(errs).toMatch(/history\.csv.*date "1966-02-30"/);
  });
  it("stops when the file is missing from the folder named as the real one", () => {
    const dir = make(null);
    expect(validate(dir, undefined, dir).join("\n")).toMatch(/history\.csv: file is missing/);
  });
  it("passes a fixture folder without the file", () => {
    expect(validate(make(null))).toEqual([]);
  });
});
