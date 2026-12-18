import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { loadData, validate } from "../src/lib/data";
import { PHRASAL } from "./setup/ste";
import { ECONOMY, ECONOMY_FARM_PREFIXES } from "../src/config/shown";
import {
  biggestCrops,
  checkFarmMeta,
  cropVolumes,
  farmIndicatorId,
  fishVolumes,
  inventoryOnJanuary,
  isVarietyOf,
  povertyDetail,
  FARM_SOURCES,
  ECONOMY_SOURCES,
} from "../scripts/openstat-economy";

const data = loadData("data");
const obs = (indicator: string) => data.observations.filter((o) => o.place === "quirino" && o.indicator === indicator);
// A sentence needs a verb. This is a plain check: a known verb form or an "-s", "-ed" or "-ing" word that is not a noun in our texts.
const VERB = /\b(is|are|was|were|does|do|did|has|have|had|reports?|gives?|shows?|counts?|rounds?|lists?|reads?|holds?|means?|uses?|checks?|keeps?|publishes?|publish|published|includes?|produces?|measures?|takes?|makes?|comes?|stays?|goes?|says?|calls?)\b/i;
// These STE checks cover sentence length, a list of phrasal verbs, "FY" and the abbreviations only.
// They do not check passive voice or grammar, so a person must still read the text.
const steProblems = (text: string): string[] => {
  const problems: string[] = [];
  for (const p of PHRASAL) if (new RegExp(`\\b${p}\\b`, "i").test(text)) problems.push(`phrasal verb "${p}"`);
  if (/\bFY\b/.test(text)) problems.push('abbreviation "FY"');
  for (const s of text.split(/(?<=[.!?])\s+/)) if (!VERB.test(s)) problems.push(`no verb in "${s}"`);
  return problems;
};
const obs_farm = () => data.observations.filter((o) => o.place === "quirino" && o.indicator.startsWith("farm_"));
const sentenceWords = (text: string) => text.split(/(?<=[.!?])\s+/).map((s) => s.trim().split(/\s+/).length);

describe("economy data files", () => {
  it("passes the data check", () => {
    expect(validate("data")).toEqual([]);
  });
  it("defines every economy indicator that an observation uses, and every observation has a known source", () => {
    const indicators = new Set(data.indicators.map((i) => i.id));
    const sources = new Set(data.sources.map((s) => s.id));
    for (const o of data.observations) {
      expect(indicators.has(o.indicator), `indicator ${o.indicator}`).toBe(true);
      expect(sources.has(o.source), `source ${o.source}`).toBe(true);
    }
  });
  it("gives each new indicator the economic category, a plain label and a unit", () => {
    const ids = [ECONOMY.povertyLow, ECONOMY.povertyHigh, ECONOMY.povertyLine, "lgu_income_php", "lgu_expenditure_php", "income_class_text", "income_class"];
    const farm = data.indicators.filter((i) => ECONOMY_FARM_PREFIXES.some((p) => i.id.startsWith(p)));
    expect(farm.length).toBeGreaterThan(0);
    for (const i of [...data.indicators.filter((x) => ids.includes(x.id)), ...farm]) {
      expect(i.category, i.id).toBe("economic");
      expect(i.label.length, i.id).toBeGreaterThan(0);
      expect(i.unit.length, i.id).toBeGreaterThan(0);
    }
    for (const i of farm) {
      const want = i.id.startsWith("livestock_") ? "head" : "metric tons";
      expect(i.unit, i.id).toBe(want);
      expect(i.id, i.id).toMatch(want === "head" ? /_head$/ : /_t$/);
    }
  });
  it("has the poverty margin around 10.2 for 2023, and a poverty line", () => {
    const share = obs(ECONOMY.poverty).find((o) => o.year === 2023)!.value!;
    expect(share).toBe(10.2);
    const low = obs(ECONOMY.povertyLow).find((o) => o.year === 2023)!.value!;
    const high = obs(ECONOMY.povertyHigh).find((o) => o.year === 2023)!.value!;
    expect(low).toBeLessThan(10.2);
    expect(high).toBeGreaterThan(10.2);
    expect(obs(ECONOMY.povertyLine).find((o) => o.year === 2023)!.value!).toBeGreaterThan(0);
    for (const year of [2018, 2021, 2023]) {
      for (const id of [ECONOMY.povertyLow, ECONOMY.povertyHigh, ECONOMY.povertyLine]) expect(obs(id).some((o) => o.year === year), `${id} ${year}`).toBe(true);
    }
  });
  it("has at most 8 farm products in each group in the newest year, each from PSA", () => {
    for (const prefix of ECONOMY_FARM_PREFIXES) {
      const rows = data.observations.filter((o) => o.place === "quirino" && o.indicator.startsWith(prefix));
      expect(rows.length, prefix).toBeGreaterThan(0);
      const newest = Math.max(...rows.map((o) => o.year));
      const inNewest = new Set(rows.filter((o) => o.year === newest).map((o) => o.indicator));
      expect(inNewest.size, prefix).toBeLessThanOrEqual(8);
      for (const o of rows) expect(o.source, o.indicator).toMatch(/^psa-openstat-/);
    }
  });
  it("takes a figure from another source only where PSA has none, and marks scene.ph as not checked", () => {
    const money = ["lgu_income_php", "lgu_expenditure_php"].flatMap(obs);
    expect(money).toHaveLength(2);
    for (const o of money) expect(o.source).toBe("scene-economy-2026");
    const scene = data.sources.find((s) => s.id === "scene-economy-2026")!;
    expect(scene.name).toMatch(/did not check them/);
    // The money belongs to the provincial government. BLGF only reports it.
    expect(scene.name).toContain("It gives the income and spending of the provincial government for the 2025 fiscal year. The Bureau of Local Government Finance (BLGF) reports these figures.");
    expect(scene.name).not.toMatch(/income and spending of the Bureau/);
  });
  it("keeps every new source description in short sentences", () => {
    for (const s of [...ECONOMY_SOURCES, ...FARM_SOURCES, data.sources.find((x) => x.id === "scene-economy-2026")!]) {
      for (const n of sentenceWords(s.name)) expect(n, s.id).toBeLessThanOrEqual(25);
    }
  });
  it("writes the new source descriptions and labels without phrasal verbs, \"FY\" or a sentence without a verb", () => {
    const names = ["psa-openstat-animals-fish", "scene-economy-2026"].map((id) => data.sources.find((s) => s.id === id)!);
    for (const s of names) expect(steProblems(s.name), s.id).toEqual([]);
    for (const s of FARM_SOURCES) expect(steProblems(s.name), s.id).toEqual([]);
    const sources = new Set(names.map((s) => s.id));
    expect(sources.size).toBe(2);
    const labels = data.indicators.filter((i) => ECONOMY_FARM_PREFIXES.some((p) => i.id.startsWith(p)) || /^poverty_(margin|line)/.test(i.id));
    for (const i of labels) expect(i.label, i.id).not.toMatch(/\bFY\b/);
  });
  it("catches the problems it looks for", () => {
    expect(steProblems("This site leaves out the year.")).toContain('phrasal verb "leaves out"');
    expect(steProblems("Figures for FY 2025.")).toEqual(expect.arrayContaining(['abbreviation "FY"']));
    expect(steProblems("Rounded to 0.1 billion pesos.").join()).toMatch(/no verb/);
    expect(steProblems("This site did not check the figures.")).toEqual([]);
  });
  it("stores the biggest crops of the newest year, recomputed from the PSA rows for Quirino", () => {
    const csv = readFileSync("tests/fixtures/economy/crops-quirino.csv", "utf8");
    const top = biggestCrops([csv], "Quirino", "2026-12-18", 8);
    const stored = new Map(obs_farm().map((o) => [o.indicator, o]));
    expect(top.crops).toHaveLength(8);
    expect(stored.size).toBe(8);
    for (const c of top.crops) {
      const o = stored.get(farmIndicatorId("farm", c.name, "t"));
      expect(o, c.name).toBeDefined();
      expect(o!.value, c.name).toBe(c.value);
      expect(o!.year, c.name).toBe(top.year);
    }
    // The next crop is smaller than the smallest stored one.
    const next = biggestCrops([csv], "Quirino", "2026-12-18", 9).crops[8];
    expect(next.value).toBeLessThan(Math.min(...top.crops.map((c) => c.value)));
  });
});

describe("poverty detail", () => {
  const csv = `"Geolocation","Annual Per Capita Poverty Threshold (in PhP) 2023","Poverty Incidence among Population (%) 2023","95% Confidence Interval (Lower Limits) 2023","95% Confidence Interval (Upper Limits) 2023"
"....Quirino a/, b/, c/",29189,10.2,8,13
`;
  it("reads the line and the margin", () => {
    expect(povertyDetail(csv, "Quirino").map((f) => [f.indicator, f.year, f.value])).toEqual([
      ["poverty_margin_low_pct", 2023, 8],
      ["poverty_margin_high_pct", 2023, 13],
      ["poverty_line_php", 2023, 29189],
    ]);
  });
  it("stops when the margin does not surround the share", () => {
    expect(() => povertyDetail(csv.replace(",8,13", ",11,13"), "Quirino")).toThrow(/does not surround/);
  });
});

describe("crops", () => {
  const csv = `"Crop","Geolocation","2024 Annual","2025 Annual","2026 Annual"
"Banana","....Quirino",100.00,120.00,..
"Banana Saba","....Quirino",50.00,60.00,..
"Banana blossom","....Quirino",10.00,12.00,..
"Coconut (w/ husk)","....Quirino",20.00,25.00,..
"Coconut Young","....Quirino",15.00,20.00,..
"..Cassava for food","....Quirino",5.00,6.00,..
"Gabi [Taro]","....Quirino",9.00,9.50,..
"Gabi, leaves with stem","....Quirino",1.00,2.00,..
"Banana","....Isabela",900.00,900.00,..
"Rubber (dry)","....Quirino",..,..,..
`;
  it("knows a variety from another crop", () => {
    expect(isVarietyOf("Banana Saba", "Banana")).toBe(true);
    expect(isVarietyOf("Coconut Young", "Coconut (w/ husk)")).toBe(true);
    expect(isVarietyOf("Bananas", "Banana")).toBe(false);
  });
  it("keeps whole crops, leaves out varieties, by-products, sub-rows, blanks and the year under way", () => {
    const r = cropVolumes(csv, "Quirino", "2026-12-18");
    expect(r.year).toBe(2025);
    expect(r.crops.map((c) => c.name)).toEqual(["Banana", "Coconut (w/ husk)", "Gabi [Taro]"]);
  });
  it("takes the biggest first and stops at the limit", () => {
    expect(biggestCrops([csv], "Quirino", "2026-12-18", 2).crops.map((c) => c.value)).toEqual([120, 25]);
  });
  it("makes ids from names", () => {
    expect(farmIndicatorId("farm", "Gabi [Taro]", "t")).toBe("farm_gabi_t");
    expect(farmIndicatorId("farm", "Cassava, fresh tubers", "t")).toBe("farm_cassava_t");
    expect(farmIndicatorId("farm", "Coconut (w/ husk)", "t")).toBe("farm_coconut_t");
    expect(farmIndicatorId("farm", "Squash fruit", "t")).toBe("farm_squash_fruit_t");
    expect(farmIndicatorId("livestock", "Swine", "head")).toBe("livestock_swine_head");
  });
});

describe("animals and fish", () => {
  const inv = `"Animal Type","Classification","Geolocation","2025 01 Jan","2025 01 Apr","2026 01 Jan","2026 01 Apr"
"Carabao","TOTAL","....Quirino",100,..,90,..
"Carabao","Smallhold","....Quirino",100,..,90,..
"Cattle","TOTAL","....Quirino",50,..,..,..
`;
  it("reads the count on 1 January", () => {
    expect([...inventoryOnJanuary(inv, "Quirino", { animalType: "Carabao" })]).toEqual([[2025, 100], [2026, 90]]);
    expect([...inventoryOnJanuary(inv, "Quirino", { animalType: "Cattle" })]).toEqual([[2025, 50]]);
  });
  it("needs exactly one total row", () => {
    expect(() => inventoryOnJanuary(inv, "Quirino", { animalType: "Goat" })).toThrow(/expected one TOTAL row/);
  });
  const fish = `"Geolocation","Subsector","2024 Annual","2025 Annual","2026 Annual"
"....Quirino","FISHERIES",1080.48,1177.39,..
"....Quirino","..Commercial Fisheries",.,.,..
"....Quirino","..Municipal Fisheries",406.55,413.00,..
"....Quirino","..Aquaculture",673.93,764.39,..
`;
  it("reads fish and checks that the parts add up to the total", () => {
    expect(fishVolumes(fish, "Quirino", "2026-12-18")).toEqual({ year: 2025, aquaculture: 764.39, municipal: 413, total: 1177.39 });
    expect(() => fishVolumes(fish.replace("764.39", "700.00"), "Quirino", "2026-12-18")).toThrow(/do not add up/);
  });
});

describe("table titles", () => {
  it("accepts a JSON title and rejects another title", () => {
    expect(() => checkFarmMeta("swine", JSON.stringify({ title: "Swine: Inventory by Classification, Province, and Quarter, 2010-2026" }))).not.toThrow();
    expect(() => checkFarmMeta("swine", JSON.stringify({ title: "Duck: Inventory by Classification, Province" }))).toThrow(/unexpected title/);
  });
});
