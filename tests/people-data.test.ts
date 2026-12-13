import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validate } from "../src/lib/data";
import {
  AGE_BANDS,
  VOTER_BANDS,
  bandLabel,
  checkAgeSex,
  checkVoters,
  loadAgeSex,
  loadVoters,
  type AgeSexRow,
  type VoterRow,
} from "../src/lib/people";

const validDir = "tests/fixtures/people/valid";
const badDir = "tests/fixtures/people/bad";
const places = new Set(["testprov"]);
const sources = new Set(["src1"]);
const none = () => null;

const ages = (): AgeSexRow[] => AGE_BANDS.map((band) => ({ place: "testprov", year: 2020, band, men: 10, women: 11, source: "src1" }));
// Men and women of the five bands add up to 130,307 (or to 130,306 with `short`).
const voters = (short = 0): VoterRow[] =>
  VOTER_BANDS.map((band, i) => ({ place: "testprov", as_of: "2025-05-12", band, men: 13000, women: i === 0 ? 13307 - short : 13000, source: "src1" }));
const ageErrors = (rows: AgeSexRow[]) => checkAgeSex(rows, places, sources).join("\n");
const voterErrors = (rows: VoterRow[], registered: (p: string, y: number) => number | null = none) =>
  checkVoters(rows, places, sources, registered).join("\n");

describe("age and voter files", () => {
  it("loads the valid fixture", () => {
    const a = loadAgeSex(validDir);
    const v = loadVoters(validDir);
    expect(a).toHaveLength(18);
    expect(v).toHaveLength(5);
    expect(a[0]).toEqual({ place: "testprov", year: 2020, band: "0-4", men: 100, women: 90, source: "src1" });
    expect(v[0]).toEqual({ place: "testprov", as_of: "2025-05-12", band: "18-24", men: 10, women: 20, source: "src1" });
    expect(checkAgeSex(a, places, sources)).toEqual([]);
    expect(checkVoters(v, places, sources, none)).toEqual([]);
  });

  it("returns [] when the files are absent", () => {
    expect(loadAgeSex("tests/fixtures/empty")).toEqual([]);
    expect(loadVoters("tests/fixtures/empty")).toEqual([]);
  });
});

describe("checkAgeSex", () => {
  const withRow = (patch: Partial<AgeSexRow>) => ageErrors(ages().map((r, i) => (i === 1 ? { ...r, ...patch } : r)));

  it("accepts a complete set", () => {
    expect(ageErrors(ages())).toBe("");
  });
  it("rejects an unknown band", () => {
    expect(withRow({ band: "5-10" })).toContain('unknown band "5-10"');
  });
  it("rejects a place and year with a band missing", () => {
    const errs = ageErrors(ages().slice(0, 17));
    expect(errs).toContain("missing band");
    expect(errs).toContain("85+");
  });
  it("checks each year on its own", () => {
    const errs = ageErrors([...ages(), ...ages().slice(1).map((r) => ({ ...r, year: 2024 }))]);
    expect(errs).toContain('"testprov" 2024: missing band "0-4"');
    expect(errs).not.toContain("2020");
  });
  it("rejects a duplicate band", () => {
    expect(ageErrors([...ages(), ages()[0]])).toContain('duplicate band "0-4"');
  });
  it("rejects negative, non-integer and unreadable counts", () => {
    expect(withRow({ men: -1 })).toMatch(/row 2.*men must be a whole number/);
    expect(withRow({ women: 1.5 })).toMatch(/row 2.*women must be a whole number/);
    expect(withRow({ women: Number.NaN })).toMatch(/row 2.*women must be a whole number/);
  });
  it("rejects a bad year, an unknown place and an unknown source", () => {
    expect(withRow({ year: Number.NaN })).toMatch(/row 2.*year/);
    expect(withRow({ place: "nowhere" })).toContain('unknown place "nowhere"');
    expect(withRow({ source: "nope" })).toContain('unknown source "nope"');
  });
});

describe("checkVoters", () => {
  const withRow = (patch: Partial<VoterRow>) => voterErrors(voters().map((r, i) => (i === 1 ? { ...r, ...patch } : r)));

  it("accepts bands that add up to the registered total for the year of as_of", () => {
    const asked: [string, number][] = [];
    const errs = voterErrors(voters(), (p, y) => (asked.push([p, y]), 130307));
    expect(errs).toBe("");
    expect(asked).toEqual([["testprov", 2025]]);
  });
  it("rejects bands that do not add up to the registered total", () => {
    const errs = voterErrors(voters(1), () => 130307);
    expect(errs).toContain("130306");
    expect(errs).toContain("130307");
  });
  it("skips the total check when there is no registered figure", () => {
    expect(voterErrors(voters(1), none)).toBe("");
  });
  it("rejects an unknown band and a missing band", () => {
    expect(withRow({ band: "25-35" })).toContain('unknown band "25-35"');
    expect(voterErrors(voters().slice(1))).toContain('missing band "18-24"');
  });
  it("rejects a duplicate band, a bad count, a bad date, an unknown place and an unknown source", () => {
    expect(voterErrors([...voters(), voters()[0]])).toContain('duplicate band "18-24"');
    expect(withRow({ men: -3 })).toMatch(/row 2.*men must be a whole number/);
    expect(withRow({ as_of: "2025-02-30" })).toContain("YYYY-MM-DD");
    expect(withRow({ place: "nowhere" })).toContain('unknown place "nowhere"');
    expect(withRow({ source: "nope" })).toContain('unknown source "nope"');
  });
});

describe("bandLabel", () => {
  it("writes a band in words", () => {
    expect(bandLabel("0-4")).toBe("Under 5");
    expect(bandLabel("5-9")).toBe("5 to 9");
    expect(bandLabel("18-24")).toBe("18 to 24");
    expect(bandLabel("60+")).toBe("60 and over");
    expect(bandLabel("85+")).toBe("85 and over");
  });
});

describe("validate() with the age and voter files", () => {
  function folder(peopleDir: string, registered?: number): string {
    const dir = mkdtempSync(join(tmpdir(), "qag-people-"));
    cpSync("tests/fixtures/valid", dir, { recursive: true });
    cpSync(peopleDir, dir, { recursive: true });
    if (registered !== undefined) {
      writeFileSync(join(dir, "indicators.csv"), "id,category,label,unit,decimals,glossary_id\nregistered_voters,other,Registered voters,voters,0,\n");
      writeFileSync(
        join(dir, "observations.csv"),
        `place,indicator,year,value,source,licence\ntestprov,registered_voters,2025,${registered},src1,L\n`,
      );
    }
    return dir;
  }

  it("passes good files, with the voter total taken from observations.csv", () => {
    // The five fixture bands add up to 170.
    expect(validate(folder(validDir, 170))).toEqual([]);
    expect(validate(folder(validDir, 171)).join("\n")).toMatch(/voters\.csv.*170.*171/);
  });
  it("reports problems in both files", () => {
    const errs = validate(folder(badDir)).join("\n");
    expect(errs).toMatch(/age-sex\.csv.*missing band "85\+"/);
    expect(errs).toMatch(/voters\.csv row 1.*unknown source "nosource"/);
  });
  it("names the file when it cannot be read", () => {
    const dir = folder(validDir);
    writeFileSync(join(dir, "voters.csv"), 'place,as_of,band,men,women,source\n"testprov,2025\n');
    expect(validate(dir).join("\n")).toMatch(/voters\.csv: cannot load/);
  });
});
