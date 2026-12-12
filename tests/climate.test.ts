import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { monthlyMm, parseClimatology, climateRows, checkAnnualAgrees } from "../scripts/climate";

const live = () => JSON.parse(readFileSync("tests/fixtures/climate/nasa-power-climatology.json", "utf8"));

describe("monthlyMm", () => {
  it("multiplies per-day by days in the month, rounded", () => {
    expect(monthlyMm(8.2, 2)).toBe(230);
    expect(monthlyMm(8.2, 1)).toBe(254);
  });
});

describe("parseClimatology", () => {
  it("reads a live NASA response", () => {
    const p = parseClimatology(live());
    expect(p.period).toEqual({ from: 2001, to: 2025 });
    expect(p.rainPerDay).toHaveLength(12);
    expect(p.tempC).toHaveLength(12);
    expect(p.rainAnnualPerDay).toBe(8.2);
    expect(p.tempAnnualC).toBe(24.88);
  });
  it("throws on a missing month", () => {
    const j = live();
    delete j.properties.parameter.T2M.MAR;
    expect(() => parseClimatology(j)).toThrow(/MAR/);
  });
  it("throws on -999", () => {
    const j = live();
    j.properties.parameter.PRECTOTCORR.JUL = -999;
    expect(() => parseClimatology(j)).toThrow(/-999/);
  });
  it("throws when the period cannot be read", () => {
    const j = live();
    delete j.header;
    expect(() => parseClimatology(j)).toThrow(/period/);
  });
});

describe("climateRows", () => {
  it("makes 26 rows for the period end year", () => {
    const p = parseClimatology(live());
    const rows = climateRows(p, "quirino", "nasa-power-climate", "L");
    expect(rows).toHaveLength(26);
    expect(rows.every((r) => r.year === "2025" && r.place === "quirino" && r.licence === "L")).toBe(true);
    const monthly = rows.filter((r) => /^rainfall_m\d\d_mm$/.test(r.indicator)).map((r) => Number(r.value));
    expect(monthly).toHaveLength(12);
    expect(Number(rows.find((r) => r.indicator === "rainfall_annual_mm")!.value)).toBe(monthly.reduce((a, b) => a + b, 0));
    expect(rows.find((r) => r.indicator === "temperature_mean_c")!.value).toBe("24.9");
  });
});

describe("checkAnnualAgrees", () => {
  it("accepts the live response and rejects 5% off", () => {
    const p = parseClimatology(live());
    expect(() => checkAnnualAgrees(p)).not.toThrow();
    expect(() => checkAnnualAgrees({ ...p, rainAnnualPerDay: p.rainAnnualPerDay * 1.05 })).toThrow();
  });
});
