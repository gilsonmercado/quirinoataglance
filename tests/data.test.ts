import { describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isFreeLicence } from "../src/lib/images";
import { formatLongDate, formatParts, todayIso, formatValue, labelSaysUnit, latest, loadData, provinceOf, series, shortLicence, validate } from "../src/lib/data";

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
    expect(latest(ds, "testprov", "population")).toEqual({ year: 2020, value: 300, source: "src1", licence: "Test licence" });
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

  it("splits number and unit, and recognises a unit the label already says", () => {
    expect(formatParts(210841, "population", ds)).toEqual({ number: "210,841", unit: "" });
    expect(labelSaysUnit("People living in Quirino", "persons")).toBe(true);
    expect(labelSaysUnit("People per square kilometre", "persons per km²")).toBe(true);
    expect(labelSaysUnit("Land area", "km²")).toBe(false);
    expect(labelSaysUnit("Municipalities", "municipalities")).toBe(true);
    expect(shortLicence("No licence stated by PSA; attributed to PSA")).toBe("none stated by PSA");
    expect(shortLicence("CC BY 3.0 IGO")).toBe("CC BY 3.0 IGO");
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

  it("accepts a place of another province, kept for comparisons only", () => {
    const dir = variant({ "places.csv": "id,name,type,psgc\ntestprov,Test Province,province,\ntesttown,Test Town,municipality,\nbatanes,Batanes,other_province,\n" });
    expect(validate(dir)).toEqual([]);
    expect(provinceOf(loadData(dir)).id).toBe("testprov");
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

describe("validate: rules the build depends on", () => {
  it("rejects a province population year that has no census date", () => {
    const bad = variant({ "observations.csv": OBS + "testprov,population,2021,5,src1,L\n" });
    expect(validate(bad).join("\n")).toMatch(/observations\.csv row 1.*2021.*CENSUS_DATES/);
    const ok = variant({ "observations.csv": OBS + "testprov,population,2020,5,src1,L\ntesttown,population,2021,5,src1,L\n" });
    expect(validate(ok).join("\n")).not.toMatch(/CENSUS_DATES/);
  });
  it("rejects an empty decimals value", () => {
    const dir = variant({ "indicators.csv": "id,category,label,unit,decimals,glossary_id\npopulation,social,P,,,\nrate,economic,R,%,1,\n" });
    expect(validate(dir).join("\n")).toMatch(/indicators\.csv row 1.*decimals/i);
  });
  it("requires exactly one province", () => {
    const none = variant({ "places.csv": "id,name,type,psgc\ntesttown,T,municipality,\n" });
    expect(validate(none).join("\n")).toMatch(/places\.csv.*exactly one province.*found 0/i);
    const two = variant({ "places.csv": "id,name,type,psgc\na,A,province,\nb,B,province,\n" });
    expect(validate(two).join("\n")).toMatch(/places\.csv.*exactly one province.*found 2/i);
  });
  it("requires an http(s) url in sources.csv", () => {
    for (const bad of ["", "example.org", "ftp://x.org", "javascript:alert(1)"]) {
      const dir = variant({ "sources.csv": `id,name,url,licence\nsrc1,A,"${bad}",L\n` });
      expect(validate(dir).join("\n"), bad).toMatch(/sources\.csv row 1.*url/i);
    }
    const ok = variant({ "sources.csv": "id,name,url,licence\nsrc1,A,http://a.org,L\n" });
    expect(validate(ok)).toEqual([]);
  });
  it("short_name is optional, but when present must be one line of text", () => {
    const ok = variant({ "sources.csv": "id,name,url,licence,short_name\nsrc1,A,http://a.org,L,Short A\n" });
    expect(validate(ok)).toEqual([]);
    const blank = variant({ "sources.csv": "id,name,url,licence,short_name\nsrc1,A,http://a.org,L,\n" });
    expect(validate(blank)).toEqual([]);
    const nl = variant({ "sources.csv": 'id,name,url,licence,short_name\nsrc1,A,http://a.org,L,"Two\nlines"\n' });
    expect(validate(nl).join("\n")).toMatch(/sources\.csv row 1.*short_name.*one line/i);
  });
  it("requires an http(s) url in documents.csv", () => {
    const dir = variant({ "documents.csv": "title,year,url,description\nPlan,2020,plan.pdf,x\nOk,2021,https://a.org/p.pdf,y\n" });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/documents\.csv row 1.*url/i);
    expect(errs).not.toMatch(/documents\.csv row 2/i);
  });
  it("still rejects unknown source, empty source on a value and 12,345", () => {
    const dir = variant({
      "observations.csv": `${OBS}testprov,population,2020,5,nope,L\ntestprov,population,2021,5,,L\ntestprov,population,2022,"12,345",src1,L\n`,
    });
    const errs = validate(dir).join("\n");
    expect(errs).toMatch(/row 1.*unknown source/i);
    expect(errs).toMatch(/row 2.*source is empty/i);
    expect(errs).toMatch(/row 3.*non-numeric/i);
  });
  it("requires a valid last-checked date that is not in the future", () => {
    const check = (text: string | null) => {
      const dir = variant({});
      if (text === null) rmSync(join(dir, "last-checked.txt"));
      else writeFileSync(join(dir, "last-checked.txt"), text);
      return validate(dir).join("\n");
    };
    expect(check(null)).toMatch(/last-checked\.txt/);
    expect(check("")).toMatch(/last-checked\.txt.*YYYY-MM-DD/);
    expect(check("9 December 2026")).toMatch(/last-checked\.txt.*YYYY-MM-DD/);
    expect(check("2026-02-30")).toMatch(/last-checked\.txt.*real/i);
    expect(check("2026-13-01")).toMatch(/last-checked\.txt.*real/i);
    expect(check("9999-01-01")).toMatch(/last-checked\.txt.*future/i);
    expect(check("2026-12-09\n")).toBe("");
    expect(check(todayIso())).toBe("");
  });
  it("formats a date as D Month YYYY in English", () => {
    expect(formatLongDate("2026-12-09")).toBe("9 December 2026");
    expect(formatLongDate("2027-01-31")).toBe("31 January 2027");
  });
  it("the real data folder has a valid last-checked file", () => {
    expect(validate("data")).toEqual([]);
  });
  it("makes npm run build run the data check first", () => {
    const build = JSON.parse(readFileSync("package.json", "utf8")).scripts.build as string;
    expect(build.startsWith("npm run check:data && ")).toBe(true);
  });
});

describe("photo credits", () => {
  const HEAD = "id,file,title,author,licence,licence_url,source_url,alt\n";
  const good = {
    id: "hero",
    file: "hero.jpg",
    title: "Rice fields",
    author: "A. Author",
    licence: "CC BY-SA 4.0",
    licence_url: "https://creativecommons.org/licenses/by-sa/4.0/",
    source_url: "https://commons.wikimedia.org/wiki/File:Hero.jpg",
    alt: "Rice fields",
  };
  const csv = (o: Record<string, string>) => {
    const r = { ...good, ...o };
    return `${HEAD}${Object.values(r).map((v) => `"${v}"`).join(",")}\n`;
  };
  const photos = mkdtempSync(join(tmpdir(), "qag-photos-"));
  writeFileSync(join(photos, "hero.jpg"), "x");
  const check = (o: Record<string, string>) => validate(variant({ "images.csv": csv(o) }), photos).join("\n");

  it("accepts a header-only file and a complete free-licence row", () => {
    expect(validate(valid)).toEqual([]);
    expect(check({})).toBe("");
    expect(loadData(variant({ "images.csv": csv({}) })).images[0].author).toBe("A. Author");
  });
  it("accepts the free licences and nothing else", () => {
    for (const l of ["CC BY 4.0", "CC BY-SA 3.0", "CC0", "Public domain", "CC BY 3.0 IGO"]) expect(isFreeLicence(l), l).toBe(true);
    for (const l of ["", "All rights reserved", "Fair use", "CC BY-NC 4.0", "CC BY-ND 4.0", "CC BY-NC-SA 4.0", "CC BY 4.0 NC", "CC BY 4.0 Whatever", "CC BY-SA 3.0 Foo"]) expect(isFreeLicence(l), l).toBe(false);
    for (const l of ["CC BY-SA 4.0", "CC BY 2.0", "CC0", "Public domain", "CC BY-SA 3.0 IGO"]) expect(isFreeLicence(l), l).toBe(true);
  });
  it("names the file and row for each missing field", () => {
    for (const f of ["author", "licence", "licence_url", "source_url"]) {
      expect(check({ [f]: "" }), f).toMatch(new RegExp(`images\\.csv row 1.*hero\\.jpg.*${f}`, "is"));
    }
  });
  it("rejects a non-free licence, a non-http URL and a missing file", () => {
    expect(check({ licence: "All rights reserved" })).toMatch(/images\.csv row 1.*hero\.jpg.*licence/is);
    expect(check({ licence_url: "ftp://x" })).toMatch(/images\.csv row 1.*hero\.jpg.*licence_url/is);
    expect(check({ source_url: "commons" })).toMatch(/images\.csv row 1.*hero\.jpg.*source_url/is);
    expect(check({ file: "nope.jpg" })).toMatch(/images\.csv row 1.*nope\.jpg.*not found/is);
  });
  it("rejects a file value that could leave the photos folder", () => {
    for (const f of ["../hero.jpg", "sub/hero.jpg", "sub\\hero.jpg", "..hero.jpg"]) {
      expect(check({ file: f }), f).toContain(f);
      expect(check({ file: f }), f).toMatch(/images\.csv row 1.*file must be a plain file name/is);
    }
  });
});

describe("validate: barangays", () => {
  const places = (...rows: string[]) =>
    variant({
      "places.csv": `id,name,type,psgc,parent\ntestprov,P,province,,\ntown,T,municipality,0000000001,\n${rows.join("\n")}\n`,
      "observations.csv": OBS,
    });
  const check = (...rows: string[]) => validate(places(...rows)).join("\n");

  it("accepts a barangay with a town parent, a prefixed id and a 10 digit psgc", () => {
    expect(check("town-a,A,barangay,0000000002,town")).toBe("");
  });
  it("requires a parent", () => {
    expect(check("town-a,A,barangay,0000000002,")).toMatch(/places\.csv row 3.*"town-a".*parent is empty/i);
  });
  it("requires the parent to be a municipality id", () => {
    expect(check("nope-a,A,barangay,0000000002,nope")).toMatch(/places\.csv row 3.*parent "nope" is not a municipality/i);
    expect(check("testprov-a,A,barangay,0000000002,testprov")).toMatch(/places\.csv row 3.*parent "testprov" is not a municipality/i);
  });
  it("requires the id to start with the parent id and a hyphen", () => {
    for (const id of ["a", "towna", "town-"]) {
      expect(check(`${id},A,barangay,0000000002,town`), id).toMatch(
        new RegExp(`places\\.csv row 3.*id "${id}" must start with "town-"`, "i"),
      );
    }
  });
  it("requires a 10 digit psgc", () => {
    for (const bad of ["", "123456789", "12345678901", "12345abcde"]) {
      expect(check(`town-a,A,barangay,${bad},town`), bad).toMatch(/places\.csv row 3.*psgc.*10 digits/i);
    }
  });
  it("rejects two places with the same psgc", () => {
    expect(check("town-a,A,barangay,0000000002,town", "town-b,B,barangay,0000000002,town")).toMatch(
      /places\.csv row 4.*duplicate psgc "0000000002"/i,
    );
    expect(check("town-a,A,barangay,0000000001,town")).toMatch(/places\.csv row 3.*duplicate psgc "0000000001"/i);
  });
});
