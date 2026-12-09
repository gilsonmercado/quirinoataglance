import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatValue, latest, loadData, series, validate } from "../src/lib/data";

const valid = "tests/fixtures/valid";
const invalid = "tests/fixtures/invalid";

describe("data layer", () => {
  const ds = loadData(valid);

  it("sorts series by year ascending and keeps empty values as null", () => {
    const s = series(ds, "testprov", "population");
    expect(s.map((p) => p.year)).toEqual([2010, 2015, 2020, 2024]);
    expect(s[3].value).toBeNull();
  });

  it("latest skips a trailing empty value", () => {
    expect(latest(ds, "testprov", "population")).toEqual({ year: 2020, value: 300, source: "src1" });
  });

  it("latest is null for unknown place or all-empty series", () => {
    expect(latest(ds, "nowhere", "population")).toBeNull();
    expect(latest(ds, "testprov", "rate")).toBeNull();
  });

  it("formats values", () => {
    expect(formatValue(210841, "population", ds)).toBe("210,841");
    expect(formatValue(12.345, "rate", ds)).toBe("12.3%");
    expect(formatValue(null, "population", ds)).toBe("Data pending");
  });

  it("validates a clean set", () => {
    expect(validate(valid)).toEqual([]);
  });

  it("reports each error with file and row", () => {
    const errs = validate(invalid).join("\n");
    expect(errs).toMatch(/observations\.csv row 2.*duplicate/i);
    expect(errs).toMatch(/observations\.csv row 3.*non-numeric/i);
    expect(errs).toMatch(/observations\.csv row 4.*unknown place/i);
    expect(errs).toMatch(/observations\.csv row 5.*unknown indicator/i);
    expect(errs).toMatch(/observations\.csv row 6.*unknown source/i);
  });
});

// Copy the valid fixture to a temp dir, overriding some files.
function variant(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "qag-"));
  cpSync(valid, dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}
const OBS = "place,indicator,year,value,source,licence\n";

describe("validate hardening", () => {
  it("rejects non-plain numeric values but accepts decimals, negatives and empty", () => {
    for (const bad of ["1e3", "0x10", "1,000", ".5", "5."]) {
      const dir = variant({ "observations.csv": `${OBS}testprov,population,2020,"${bad}",src1,L\n` });
      expect(validate(dir).join("\n"), bad).toMatch(/observations\.csv row 1.*non-numeric/i);
    }
    const ok = variant({
      "observations.csv": `${OBS}testprov,rate,2020,-1.25,src1,L\ntestprov,rate,2021,,src1,L\n`,
    });
    expect(validate(ok)).toEqual([]);
  });

  it("reports duplicate ids in places, indicators and sources", () => {
    const dir = variant({
      "places.csv": "id,name,type,psgc\ntestprov,A,province,\ntestprov,B,province,\n",
      "indicators.csv":
        "id,category,label,unit,decimals,glossary_id\npopulation,social,P,,0,\npopulation,social,P2,,0,\n",
      "sources.csv": "id,name,url,licence\nsrc1,A,https://a.org,L\nsrc1,B,https://b.org,L\n",
    });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/places\.csv.*duplicate id "testprov"/i);
    expect(errs).toMatch(/indicators\.csv.*duplicate id "population"/i);
    expect(errs).toMatch(/sources\.csv.*duplicate id "src1"/i);
  });

  it("checks indicator category, place type and decimals", () => {
    const dir = variant({
      "places.csv": "id,name,type,psgc\ntestprov,A,county,\n",
      "indicators.csv":
        "id,category,label,unit,decimals,glossary_id\npopulation,weird,P,,0,\nrate,economic,R,%,-1,\nx,social,X,,1.5,\ny,social,Y,,abc,\n",
    });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/places\.csv.*invalid type "county"/i);
    expect(errs).toMatch(/indicators\.csv.*invalid category "weird"/i);
    expect(errs).toMatch(/indicators\.csv.*invalid decimals "-1"/i);
    expect(errs).toMatch(/indicators\.csv.*invalid decimals "1\.5"/i);
    expect(errs).toMatch(/indicators\.csv.*invalid decimals "abc"/i);
  });

  it("requires source and licence when a value is present", () => {
    const dir = variant({
      "observations.csv": `${OBS}testprov,population,2020,5,,L\ntestprov,population,2021,5,src1,\ntestprov,population,2022,,,\n`,
    });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/observations\.csv row 1.*source/i);
    expect(errs).toMatch(/observations\.csv row 2.*licence/i);
    expect(errs).not.toMatch(/row 3/);
  });

  it("names the file on a csv structural error", () => {
    const dir = variant({ "sources.csv": 'id,name,url,licence\nsrc1,"unterminated,u,L\n' });
    expect(validate(dir).join("\n")).toMatch(/sources\.csv/);
  });
});

describe("glossary validation", () => {
  it("fails when an indicator glossary_id is missing from glossary.csv", () => {
    const dir = variant({
      "indicators.csv": "id,category,label,unit,decimals,glossary_id\npopulation,social,P,,0,nope\nrate,economic,R,%,1,\n",
      "glossary.csv": "id,term,definition\npopulation,Population,People.\n",
    });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/indicators\.csv row 1.*glossary_id "nope".*glossary\.csv/i);
  });
  it("passes when every glossary_id exists", () => {
    const dir = variant({
      "indicators.csv": "id,category,label,unit,decimals,glossary_id\npopulation,social,P,,0,pop\nrate,economic,R,%,1,\n",
      "glossary.csv": "id,term,definition\npop,Population,People.\n",
    });
    expect(validate(dir)).toEqual([]);
  });
  it("reports duplicate glossary ids", () => {
    const dir = variant({ "glossary.csv": "id,term,definition\na,A,x.\na,B,y.\n" });
    expect(validate(dir).join("\n")).toMatch(/glossary\.csv row 2.*duplicate id "a"/i);
  });
});
