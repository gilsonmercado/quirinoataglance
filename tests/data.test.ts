import { describe, expect, it } from "vitest";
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
