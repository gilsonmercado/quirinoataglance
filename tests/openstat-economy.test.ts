import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import {
  valuesByYear,
  sectorValues,
  sectorIndicatorId,
  completeYears,
  checkGdpUnit,
  checkSectors,
  economyFigures,
  checkTableMeta,
  ECONOMY_SOURCES,
  SRC_PPA,
  SRC_POVERTY,
  SRC_CROPS,
  FARM_SOURCES,
} from "../scripts/openstat-economy";
import { SRC_PSGC, SRC_PSGC_NAME } from "../scripts/psgc-parse";
import { SHORT_NAMES } from "../scripts/openstat-parse";

const GDP_COL = /^At Current Prices (\d{4})$/;
const GROWTH_COL = /^At Constant 2018 Prices \d{4}-(\d{4})$/;
const POVERTY_COL = /^Poverty Incidence among Population \(%\) (\d{4})$/;

const gdpCsv = `"Geolocation","At Current Prices 2024","At Current Prices 2025","At Constant 2018 Prices 2025"
"Region II (Cagayan Valley)",500000000.1,520000000.2,400000000.3
"..Quirino",27165580.7644073,28505750.31,24470879.3761299
`;
const povertyCsv = `"Geolocation","Annual Per Capita Poverty Threshold (in PhP) 2023","Poverty Incidence among Population (%) 2021","Poverty Incidence among Population (%) 2023"
"PHILIPPINES r1, 1/, 2/, 3/",33296,18.1,15.5
"....Quirino a/, b/, c/",29189,9.1,10.2
`;
const growthCsv = `"Geolocation","At Current Prices 2019-2020","At Constant 2018 Prices 2019-2020","At Constant 2018 Prices 2020-2021"
"..Quirino",-4.707340795033250,-5.62,5.832991887297910
`;
const perPersonCsv = `"Geolocation","At Current Prices 2024","At Current Prices 2025","At Constant 2018 Prices 2025"
"..Quirino",129148.9650922890,134517.5583643950,115477.1549194230
`;
const cropsCsv = `"Ecosystem/Croptype","Geolocation","2024 Annual","2025 Semester 1","2025 Annual","2026 Annual"
"Irrigated Palay","....Quirino",1.00,1.00,1.00,..
"Palay","....Quirino",100.00,40.00,110.00,..
"Palay","....Isabela",900.00,400.00,910.00,..
"Corn","....Quirino",200.00,90.00,210.00,55.00
`;

// 16 sectors adding up to the province's GDP of each year (thousand pesos).
const SECTORS = Array.from({ length: 16 }, (_, i) => `Sector ${i + 1}, and more`);
const sectorCsv = (names = SECTORS) =>
  `"Sector","Geolocation","At Current Prices 2024","At Current Prices 2025"\n` +
  names
    .map((s) => `"${s}","..Isabela",/s,/s\n"${s}","..Quirino",${27165580.7644073 / 16},${28505750.31 / 16}\n`)
    .join("");

describe("valuesByYear", () => {
  it("reads one province row by year", () => {
    const gdp = valuesByYear(gdpCsv, { province: "Quirino", column: GDP_COL });
    expect(gdp.get(2025)).toBe(28505750.31);
    expect([...gdp.keys()]).toEqual([2024, 2025]);
  });
  it("ignores footnote marks after the name", () => {
    expect(valuesByYear(povertyCsv, { province: "Quirino", column: POVERTY_COL }).get(2023)).toBe(10.2);
  });
  it("takes the later year of a growth period, and negative values", () => {
    expect(valuesByYear(growthCsv, { province: "Quirino", column: GROWTH_COL }).get(2020)).toBe(-5.62);
  });
  it("picks the row matching the key column", () => {
    const opts = { province: "Quirino", column: /^(\d{4}) Annual$/, key: { header: "Ecosystem/Croptype", value: "Palay" } };
    expect([...valuesByYear(cropsCsv, opts)]).toEqual([[2024, 100], [2025, 110]]); // 2026 is ".."
  });
  it("throws when no column matches", () => {
    expect(() => valuesByYear(gdpCsv, { province: "Quirino", column: /^Nothing (\d{4})$/ })).toThrow(/column.*Nothing/);
  });
  it("throws when the province is absent", () => {
    expect(() => valuesByYear(gdpCsv, { province: "Batanes", column: GDP_COL })).toThrow(/"Batanes".*exactly once.*found 0/);
  });
  it("throws when the province is there twice", () => {
    const twice = gdpCsv + `"....Quirino a/",1,2,3\n`;
    expect(() => valuesByYear(twice, { province: "Quirino", column: GDP_COL })).toThrow(/"Quirino".*exactly once.*found 2/);
  });
  it("throws when the key column is missing", () => {
    expect(() => valuesByYear(gdpCsv, { province: "Quirino", column: GDP_COL, key: { header: "Sector", value: "x" } })).toThrow(/"Sector"/);
  });
});

describe("cells that are not numbers", () => {
  const opts = { province: "Quirino", column: GDP_COL };
  it("leaves out the known blanks", () => {
    for (const blank of ["..", "/s", ""]) {
      const csv = gdpCsv.replace("28505750.31", blank);
      expect([...valuesByYear(csv, opts).keys()], blank).toEqual([2024]);
    }
  });
  it("throws on anything else, naming the cell and column", () => {
    for (const odd of ["28505750.31 p", "-", "n/a", '"28,505,750.31"']) {
      const csv = gdpCsv.replace("28505750.31", odd);
      expect(() => valuesByYear(csv, opts), odd).toThrow(/At Current Prices 2025.*not a number/);
    }
  });
  it("throws on a marked number in the industry table", () => {
    const csv = sectorCsv().replace(String(28505750.31 / 16), `${28505750.31 / 16} p`);
    expect(() => sectorValues(csv, "Quirino", 2025)).toThrow(/^industry table, "Sector 1.*not a number/);
  });
  it("names the table that holds the odd cell", () => {
    const tables = { gdp: gdpCsv, growth: growthCsv, perPerson: perPersonCsv, sectors: sectorCsv(), poverty: povertyCsv, crops: cropsCsv };
    const run = (change: Partial<typeof tables>) => () =>
      economyFigures({ ...tables, ...change }, { province: "Quirino", population2024: 210841, today: "2026-12-10" });
    expect(run({ poverty: povertyCsv.replace("9.1,10.2", "9.1,n/a") })).toThrow(/^poverty table, "Quirino".*"n\/a" is not a number/);
    expect(run({ gdp: gdpCsv.replace("28505750.31", "n/a") })).toThrow(/^GDP table, "Quirino".*not a number/);
  });
});

describe("table title and unit", () => {
  const px = (title: string, units: string) => `CHARSET="ANSI";\r\nTITLE="${title}";\r\nCONTENTS="x";\r\nUNITS="${units}";\r\nDATA=\r\n1 2;\r\n`;
  // As PSA served them on 10 December 2026.
  const real = {
    gdp: ["Gross Domestic Product by Province and HUC by Geolocation, Type of Valuation and Year", "In Thousand Philippine Pesos"],
    growth: ["Gross Domestic Product by Province and HUC, Growth Rates by Geolocation, Type of Valuation and Year", "In Percent"],
    perPerson: ["Per Capita Gross Domestic Product by Province and HUC by Geolocation, Type of Valuation and Year", "In Philippine Peso"],
    sectors: ["Gross Domestic Product by Industry, Province and HUC by Sector, Geolocation, Type of Valuation and Year", "In Thousand Philippine Pesos"],
    poverty: [
      "Annual Per Capita Poverty Threshold and Poverty Incidence Among Population with Measures of Precision, by Region and Province: 2018, 2021, and 2023 by Geolocation, Parameters and Year",
      "Threshold (in Php), Poverty Incidence, Coefficient of Variation, Standard Error, Confidence Interval (in percent)",
    ],
    crops: [
      "Palay and Corn: Volume of Production in Metric Tons by Ecosystem/Croptype, Quarter, Semester, Region and Province, 1987-2026 by Ecosystem/Croptype, Geolocation, Year and Period",
      "metric tons",
    ],
  } as const;
  const tables = Object.keys(real) as (keyof typeof real)[];

  it("accepts the six tables as published", () => {
    for (const t of tables) expect(() => checkTableMeta(t, px(...(real[t] as [string, string]))), t).not.toThrow();
  });
  it("throws when a unit changes", () => {
    for (const t of tables) expect(() => checkTableMeta(t, px(real[t][0], "In Million Somethings")), t).toThrow(/unit.*In Million Somethings/i);
  });
  it("throws when a title changes", () => {
    for (const t of tables) expect(() => checkTableMeta(t, px("Number of Registered Vehicles", real[t][1])), t).toThrow(/title.*Registered Vehicles/i);
  });
  it("does not take one GDP table for another", () => {
    expect(() => checkTableMeta("gdp", px(real.perPerson[0], real.gdp[1]))).toThrow(/title/);
    expect(() => checkTableMeta("gdp", px(real.growth[0], real.gdp[1]))).toThrow(/title/);
  });
  it("accepts a harvest table that has gained a year", () => {
    expect(() => checkTableMeta("crops", px(real.crops[0].replace("1987-2026", "1987-2027"), "metric tons"))).not.toThrow();
  });
  it("reads a value PX has split over two lines", () => {
    const split = px(...(real.crops as unknown as [string, string])).replace("Volume of Production", 'Volume of "\r\n"Production');
    expect(() => checkTableMeta("crops", split)).not.toThrow();
  });
  it("throws when there is no title or unit line", () => {
    expect(() => checkTableMeta("crops", px(...(real.crops as unknown as [string, string])).replace("UNITS=", "OTHER="))).toThrow(/no UNITS/);
    expect(() => checkTableMeta("crops", "<html>Error</html>")).toThrow(/no TITLE/);
  });
});

describe("harvest years", () => {
  const corn = valuesByYear(cropsCsv, { province: "Quirino", column: /^(\d{4}) Annual$/, key: { header: "Ecosystem/Croptype", value: "Corn" } });
  it("drops a numeric annual figure for the year of the import", () => {
    expect(corn.get(2026)).toBe(55);
    expect([...completeYears(corn, "2026-12-10").keys()]).toEqual([2024, 2025]);
  });
  it("keeps it once that year is over", () => {
    expect(completeYears(corn, "2027-01-01").get(2026)).toBe(55);
  });
});

describe("sectorValues", () => {
  it("lists the province's sectors for one year", () => {
    const v = sectorValues(sectorCsv(), "Quirino", 2025);
    expect(v).toHaveLength(16);
    expect(v[0]).toEqual({ sector: "Sector 1, and more", value: 28505750.31 / 16 });
  });
  it("throws when the year's column is missing or the province absent", () => {
    expect(() => sectorValues(sectorCsv(), "Quirino", 2031)).toThrow(/At Current Prices 2031/);
    expect(() => sectorValues(sectorCsv(), "Batanes", 2025)).toThrow(/Batanes/);
  });
  it("throws when a sector is listed twice", () => {
    expect(() => sectorValues(sectorCsv([...SECTORS, SECTORS[0]]), "Quirino", 2025)).toThrow(/twice/);
  });
  it("makes an indicator id from PSA's sector name", () => {
    expect(sectorIndicatorId("Agriculture, Forestry, and Fishing")).toBe("gdp_industry_agriculture_forestry_and_fishing");
  });
});

describe("checks that stop the import", () => {
  it("accepts GDP in thousand pesos and rejects it in millions", () => {
    expect(() => checkGdpUnit(27165580.76, 129148.97, 210841)).not.toThrow();
    expect(() => checkGdpUnit(27165.58, 129148.97, 210841)).toThrow(/unit/);
    expect(() => checkGdpUnit(27165580764, 129148.97, 210841)).toThrow(/unit/);
  });
  it("accepts 16 sectors adding up to GDP", () => {
    expect(() => checkSectors(sectorValues(sectorCsv(), "Quirino", 2025), 28505750.31)).not.toThrow();
  });
  it("rejects a missing sector", () => {
    const short = sectorValues(sectorCsv(SECTORS.slice(1)), "Quirino", 2025);
    expect(() => checkSectors(short, 28505750.31)).toThrow(/16 sectors.*15/);
  });
  it("rejects sectors that do not add up to GDP", () => {
    const v = sectorValues(sectorCsv(), "Quirino", 2025);
    v[0] = { ...v[0], value: 0 };
    expect(() => checkSectors(v, 28505750.31)).toThrow(/add up/);
  });
});

describe("economyFigures", () => {
  const csv = { gdp: gdpCsv, growth: growthCsv, perPerson: perPersonCsv, sectors: sectorCsv(), poverty: povertyCsv, crops: cropsCsv };
  const opts = { province: "Quirino", population2024: 210841, today: "2026-12-10" };
  const pick = (id: string) => economyFigures(csv, opts).figures.filter((f) => f.indicator === id);

  it("converts thousand pesos to PHP million and rounds pesos per person", () => {
    expect(pick("gdp_current_php").at(-1)).toEqual({ indicator: "gdp_current_php", year: 2025, value: 28506, source: SRC_PPA });
    expect(pick("gdp_per_person_php").at(-1)!.value).toBe(134518);
    expect(pick("gdp_industry_sector_1_and_more")).toEqual([{ indicator: "gdp_industry_sector_1_and_more", year: 2025, value: 1782, source: SRC_PPA }]);
  });
  it("keeps growth and poverty as published, with their sources", () => {
    expect(pick("gdp_growth_pct")[0]).toEqual({ indicator: "gdp_growth_pct", year: 2020, value: -5.62, source: SRC_PPA });
    expect(pick("poverty_incidence_pct").at(-1)).toEqual({ indicator: "poverty_incidence_pct", year: 2023, value: 10.2, source: SRC_POVERTY });
  });
  it("imports finished harvest years only", () => {
    expect(pick("palay_production_t").map((f) => f.year)).toEqual([2024, 2025]);
    expect(pick("corn_production_t")).toEqual([
      { indicator: "corn_production_t", year: 2024, value: 200, source: SRC_CROPS },
      { indicator: "corn_production_t", year: 2025, value: 210, source: SRC_CROPS },
    ]);
  });
  it("stops when a series is empty", () => {
    const empty = povertyCsv.replace("9.1,10.2", "..,..");
    expect(() => economyFigures({ ...csv, poverty: empty }, opts)).toThrow(/poverty.*no figures/i);
  });
  it("stops when a table has changed its unit", () => {
    const millions = gdpCsv.replace("27165580.7644073,28505750.31", "27165.58,28505.75");
    expect(() => economyFigures({ ...csv, gdp: millions }, opts)).toThrow(/unit/);
  });
});

describe("economy data in the repository", () => {
  const read = (f: string) => parse(readFileSync(`data/${f}`, "utf8"), { columns: true }) as Record<string, string>[];
  const obs = read("observations.csv");
  const of = (id: string) => obs.filter((o) => o.indicator === id);

  it("has the 2025 size of the economy in PHP million and per person in pesos", () => {
    expect(of("gdp_current_php").find((o) => o.year === "2025")).toMatchObject({ place: "quirino", value: "28506", source: SRC_PPA });
    expect(of("gdp_per_person_php").find((o) => o.year === "2025")!.value).toBe("134518");
  });
  it("has 16 industries for the latest year, each with an indicator labelled as PSA names it", () => {
    const rows = obs.filter((o) => o.indicator.startsWith("gdp_industry_"));
    expect(rows).toHaveLength(16);
    expect(new Set(rows.map((r) => r.year))).toEqual(new Set(["2025"]));
    const indicators = read("indicators.csv");
    for (const r of rows) {
      const ind = indicators.find((i) => i.id === r.indicator)!;
      expect(ind).toMatchObject({ category: "economic", unit: "PHP million", decimals: "0" });
      expect(sectorIndicatorId(ind.label)).toBe(r.indicator);
    }
  });
  it("says in the glossary that growth is after removing price increases", () => {
    expect(read("glossary.csv").find((g) => g.id === "gdp_growth")!.definition).toContain("after removing the effect of price rises");
  });
  it("has poverty years and whole harvest years only", () => {
    expect(of("poverty_incidence_pct").map((o) => o.year)).toEqual(["2018", "2021", "2023"]);
    for (const id of ["palay_production_t", "corn_production_t"]) {
      expect(of(id)[0].year, id).toBe("1987");
      expect(of(id).at(-1)!.year, id).toBe("2025");
    }
  });
  it("describes each source briefly, in plain words, the same in the importer and in sources.csv", () => {
    const sources = read("sources.csv");
    const name = (id: string) => ECONOMY_SOURCES.find((s) => s.id === id)!.name;
    for (const s of ECONOMY_SOURCES) {
      expect(sources.find((x) => x.id === s.id)!.name, s.id).toBe(s.name);
      expect(s.name.length, s.id).toBeLessThanOrEqual(220);
      expect(s.name, s.id).toMatch(/^PSA OpenSTAT, /);
      // The page adds ", <years>" after the name.
      expect(s.name, s.id).not.toMatch(/\.$/);
      expect(s.name, s.id).not.toMatch(/current prices|constant|official/i);
    }
    expect(name(SRC_PPA)).toMatch(/Provincial Product Accounts/);
    expect(name(SRC_PPA)).toMatch(/Pesos are in the money of each year\./);
    expect(name(SRC_PPA)).toMatch(/Growth does not include price increases\./);
    expect(name(SRC_PPA)).toMatch(/thousands of pesos to millions.*rounded/);
    expect(name(SRC_POVERTY)).toMatch(/poverty/);
    expect(name(SRC_CROPS)).toMatch(/rice \(palay\) and corn, and of other crops/);
    expect(name(SRC_CROPS)).toMatch(/does not include the current year, because its data is not complete/);
  });
  it("keeps the animal and fish note exactly, and every importer-owned source row equals sources.csv", () => {
    const sources = read("sources.csv");
    // Every economy source row (PPA, poverty, crops), compared in full.
    for (const s of ECONOMY_SOURCES) expect(sources.find((x) => x.id === s.id)!.name, s.id).toBe(s.name);
    for (const s of FARM_SOURCES) {
      expect(sources.find((x) => x.id === s.id)!.name, s.id).toBe(s.name);
      expect(s.name).toContain("Fish figures do not include the current year, because its data is not complete".trim());
      expect(s.name).toContain("Animal figures are counts on 1 January.");
    }
    expect(sources.find((x) => x.id === SRC_PSGC)!.name).toBe(SRC_PSGC_NAME);
  });
  it("lists the three sources with short names and the licence", () => {
    const sources = read("sources.csv");
    for (const s of ECONOMY_SOURCES) {
      expect(sources.find((x) => x.id === s.id)).toMatchObject({ short_name: SHORT_NAMES[s.id], licence: "No licence stated by PSA; attributed to PSA" });
    }
    expect(ECONOMY_SOURCES.map((s) => SHORT_NAMES[s.id])).toEqual(["PSA Provincial Product Accounts", "PSA poverty statistics", "PSA crop statistics"]);
  });
});
