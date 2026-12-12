import { describe, expect, it } from "vitest";
import {
  vitalSeries,
  vitalLatest,
  joinYears,
  checkVitalMeta,
  seriesDisagreement,
  VITAL_SOURCES,
  SRC_BIRTHS,
  SRC_DEATHS,
} from "../scripts/openstat-vital";
import { SHORT_NAMES } from "../scripts/openstat-parse";

// Shapes copied from the real tables (PSA OpenSTAT, read 10 December 2026).
const birthsSeriesCsv = `"Geolocation","2013 Both Sexes","2013 Male","2013 Female","2023 Both Sexes","2023 Male","2023 Female"
"PHILIPPINES",1761602,917110,844492,1500000,700000,800000
"….ISABELA",9999,1,1,8888,1,1
"….QUIRINO",3619,1876,1743,3155,1639,1516
"…......Quirino",5,2,3,6,3,3
`;
const deathsSeriesCsv = `"Geolocation","2020 Both Sexes","2020 Male","2020 Female","2021 Both Sexes","2021 Male","2021 Female"
"....ILOCOS SUR",1,1,0,1,1,0
"....QUIRINO",878,541,337,1524,879,645
`;

const head = `"Geolocation","Place of Occurrence Both Sexes","Place of Occurrence Male","Place of Occurrence Female","Usual Residence Both Sexes","Usual Residence Male","Usual Residence Female"`;
const town = (n: string, occ: number, res: number) => `"......${n}",${occ},0,0,${res},0,0`;
const births2024Csv = `${head}
"....ISABELA",1,0,0,1,0,0
"......Quirino",30,12,18,107,48,59
"....QUIRINO",2491,1321,1170,2750,1443,1307
${town("Aglipay", 400, 406)}
${town("Cabarroguis", 1788, 482)}
${town("Diffun", 300, 756)}
${town("Maddela", 300, 503)}
${town("Nagtipunan", 200, 372)}
${town("Saguday", 100, 231)}
"....SOUTH COTABATO",5,0,0,5,0,0
"......President Quirino",66,28,38,621,304,317
`;
const BIRTHS_COLS = { births: "Usual Residence Both Sexes" };

const dHead = `"Geolocation","Total Deaths Place of Usual Residence","Total Deaths Place of Occurrence","Maternal Deaths Place of Usual Residence","Maternal Deaths Place of Occurrence","Infant Deaths Place of Usual Residence","Infant Deaths Place of Occurrence"`;
const dTown = (n: string, total: number, maternal: number, infant: number) => `"......${n}",${total},0,${maternal},0,${infant},0`;
const deaths2024Csv = `${dHead}
"......Quirino",39,30,0,0,1,0
"....QUIRINO",1237,1085,1,1,33,17
${dTown("Aglipay", 200, 0, 5)}
${dTown("Cabarroguis", 200, 1, 6)}
${dTown("Diffun", 300, 0, 8)}
${dTown("Maddela", 250, 0, 7)}
${dTown("Nagtipunan", 150, 0, 4)}
${dTown("Saguday", 137, 0, 3)}
`;
const DEATH_COLS = {
  deaths: "Total Deaths Place of Usual Residence",
  infant: "Infant Deaths Place of Usual Residence",
  maternal: "Maternal Deaths Place of Usual Residence",
};

describe("vitalSeries", () => {
  it("reads the Quirino province row, written with a leading ellipsis in the births table", () => {
    const m = vitalSeries(birthsSeriesCsv);
    expect(m.get(2013)).toBe(3619);
    expect(m.get(2023)).toBe(3155);
    expect(m.size).toBe(2);
  });
  it("reads the deaths row and uses only both-sexes columns", () => {
    const m = vitalSeries(deathsSeriesCsv);
    expect(m.get(2021)).toBe(1524);
    expect(m.get(2020)).toBe(878);
  });
  it("stops when the province is missing or listed twice", () => {
    expect(() => vitalSeries(`"Geolocation","2013 Both Sexes"\n"....ISABELA",1\n`)).toThrow(/QUIRINO/);
    expect(() => vitalSeries(`"Geolocation","2013 Both Sexes"\n"....QUIRINO",1\n"....QUIRINO",2\n`)).toThrow(/exactly once/);
  });
  it("stops on a cell mark it does not know, naming the table", () => {
    expect(() => vitalSeries(`"Geolocation","2013 Both Sexes"\n"....QUIRINO",12x\n`, "births series")).toThrow(/births series.*12x/);
  });
  it("leaves out a year PSA has no figure for", () => {
    expect(vitalSeries(`"Geolocation","2013 Both Sexes","2014 Both Sexes"\n"....QUIRINO",5,..\n`).has(2014)).toBe(false);
  });
});

describe("vitalLatest", () => {
  it("takes the province row and its six towns, by usual residence", () => {
    const b = vitalLatest(births2024Csv, BIRTHS_COLS);
    expect(b.province.births).toBe(2750);
    expect(b.towns.map((t) => t.name)).toEqual(["Aglipay", "Cabarroguis", "Diffun", "Maddela", "Nagtipunan", "Saguday"]);
    expect(b.towns.find((t) => t.name === "Cabarroguis")!.values.births).toBe(482); // not 1788
  });
  it("reads several columns, and keeps a maternal death count of 0 as 0", () => {
    const d = vitalLatest(deaths2024Csv, DEATH_COLS);
    expect(d.province).toEqual({ deaths: 1237, infant: 33, maternal: 1 });
    expect(d.towns.find((t) => t.name === "Aglipay")!.values.maternal).toBe(0);
  });
  it("stops when a seventh town or a missing town appears", () => {
    const seventh = births2024Csv.replace(`"....SOUTH`, `${town("Extra", 1, 0)}\n"....SOUTH`);
    expect(() => vitalLatest(seventh, BIRTHS_COLS)).toThrow(/towns/);
    const missing = births2024Csv.replace(town("Saguday", 100, 231) + "\n", "");
    expect(() => vitalLatest(missing, BIRTHS_COLS)).toThrow(/towns/);
  });
  it("stops when the towns do not add up to the province", () => {
    expect(() => vitalLatest(births2024Csv.replace("2750,1443", "2751,1443"), BIRTHS_COLS)).toThrow(/town sum/);
  });
  it("stops when the province is listed twice", () => {
    expect(() => vitalLatest(births2024Csv.replace(`"....SOUTH`, `"....QUIRINO",1,0,0,1,0,0\n"....SOUTH`), BIRTHS_COLS)).toThrow(/exactly once/);
  });
  it("stops on an unknown cell mark and on a missing column", () => {
    expect(() => vitalLatest(births2024Csv.replace("2750,1443", "2750x,1443"), BIRTHS_COLS)).toThrow(/2750x/);
    expect(() => vitalLatest(births2024Csv, { births: "Nope" })).toThrow(/Nope/);
  });
});

describe("joinYears", () => {
  it("adds the latest year when the series lacks it", () => {
    const m = joinYears(new Map([[2013, 1], [2014, 2]]), { year: 2015, value: 3 }, "2026-12-10");
    expect([...m]).toEqual([[2013, 1], [2014, 2], [2015, 3]]);
  });
  it("keeps the series value when it already has the latest year", () => {
    const m = joinYears(new Map([[2013, 1], [2014, 2]]), { year: 2014, value: 99 }, "2026-12-10");
    expect(m.get(2014)).toBe(2);
  });
  it("matches the real values", () => {
    const series = new Map<number, number>();
    for (let y = 2013; y <= 2023; y++) series.set(y, y === 2022 ? 3210 : y === 2023 ? 3155 : 3000);
    expect(joinYears(series, { year: 2024, value: 2750 }, "2026-12-10").get(2024)).toBe(2750);
  });
  it("stops on a gap", () => {
    const series = new Map<number, number>();
    for (let y = 2013; y <= 2023; y++) if (y !== 2021) series.set(y, 1);
    expect(() => joinYears(series, { year: 2024, value: 1 }, "2026-12-10")).toThrow(/2021/);
  });
  it("stops when the first year is not 2013", () => {
    expect(() => joinYears(new Map([[2014, 1]]), { year: 2015, value: 1 }, "2026-12-10")).toThrow(/2013/);
  });
  it("drops the year still under way", () => {
    const series = new Map<number, number>();
    for (let y = 2013; y <= 2025; y++) series.set(y, 1);
    const m = joinYears(series, { year: 2026, value: 5 }, "2026-12-10");
    expect(m.has(2026)).toBe(false);
    expect(m.get(2025)).toBe(1);
  });
});

describe("checkVitalMeta", () => {
  const px = (title: string, description = title, units = "Counts") => `TITLE="${title}";\nDESCRIPTION="${description}";\nUNITS="${units}";\n`;
  it("accepts the real titles and returns the year of the latest-year tables", () => {
    expect(checkVitalMeta("birthsSeries", px("Number of Registered Live Births by Sex and by Usual Residence of Mother (Region, Province and Highly Urbanized City), Philippines: January - December 2013-2023 by Geolocation, Year and Sex"))).toBeUndefined();
    expect(checkVitalMeta("deathsSeries", px("Number of Registered Death by Usual Residence and Sex by Geolocation, Year and Sex"))).toBeUndefined();
    expect(checkVitalMeta("births", px("Number of Registered Live Births by Place of Occurence, Usual Residence of Mother, Sex of the Child, and by Region,  Province, and City/Municipality, Philippines: 2024 by Geolocation, Place and Sex"))).toBe(2024);
    expect(
      checkVitalMeta("deaths", px(
        "Number of Registered Total Deaths, Maternal Deaths, and Infant Deaths by Place of Usual Residence and Place of Occurrence by Geolocation, Type of Death and Place",
        "Number of Registered Total Deaths, Maternal Deaths, and Infant Deaths by Place of Usual Residence and Place of Occurrence, Philippines: 2024",
      )),
    ).toBe(2024);
  });
  it("stops when the wording or unit changed", () => {
    expect(() => checkVitalMeta("births", px("Number of Registered Live Births by Place of Occurence, Philippines: 2024 by Geolocation"))).toThrow(/births table/);
    expect(() => checkVitalMeta("deathsSeries", px("Number of Registered Death by Usual Residence and Sex by Geolocation, Year and Sex", undefined, "Rate"))).toThrow(/unit/);
    expect(() => checkVitalMeta("births", "UNITS=\"Counts\";\n")).toThrow(/TITLE/);
  });
});

describe("sources", () => {
  it("has plain-worded sources with short names", () => {
    expect(VITAL_SOURCES.map((s) => s.id)).toEqual([SRC_BIRTHS, SRC_DEATHS]);
    expect(VITAL_SOURCES[0].name).toBe("PSA OpenSTAT, registered births by the mother's usual residence, as published. This site leaves out the year still under way");
    expect(VITAL_SOURCES[1].name).toBe("PSA OpenSTAT, registered deaths by usual residence, as published. This site leaves out the year still under way");
    expect(SHORT_NAMES[SRC_BIRTHS]).toBe("PSA births");
    expect(SHORT_NAMES[SRC_DEATHS]).toBe("PSA deaths");
  });
});

describe("seriesDisagreement", () => {
  const series = new Map([[2023, 100], [2024, 120]]);
  it("is silent when the series lacks the latest year", () => {
    expect(seriesDisagreement("Births", new Map([[2023, 100]]), { year: 2024, value: 120 })).toBeNull();
  });
  it("is silent when both agree", () => {
    expect(seriesDisagreement("Births", series, { year: 2024, value: 120 })).toBeNull();
  });
  it("names the indicator, year and both values when they differ", () => {
    const msg = seriesDisagreement("Births", series, { year: 2024, value: 118 })!;
    for (const part of ["Births", "2024", "120", "118"]) expect(msg).toContain(part);
  });
});
