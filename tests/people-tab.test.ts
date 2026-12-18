import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { annualGrowth, censusRows } from "../src/lib/census";
import { CENSUS_DATES } from "../src/config/census";
import { ON_HOLD_INDICATORS, HOME_TILES } from "../src/config/shown";
import { loadData, provinceOf, series } from "../src/lib/data";
import { buildNav } from "../src/lib/nav";
import { site } from "../src/config/site";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import KeyFigure from "../src/components/KeyFigure.astro";
import { steTabSuite } from "./setup/ste";

const read = (root: string, path: string) => readFileSync(`${root}/${path}/index.html`, "utf8");
const docOf = (html: string) => new JSDOM(html).window.document;
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

const HEADINGS = [
  "Population at each census",
  "Compared with Cagayan Valley",
  "Of every 100 people, by town",
  "Age and sex",
  "Registered voters",
  "Households",
  "More figures",
  "Births and deaths",
  "Sources for this page",
];

steTabSuite("data-bank/people");

describe("annualGrowth", () => {
  it("is PSA's exponential rate over the exact interval between census dates", () => {
    expect(Math.round(annualGrowth(203828, "2020-05-01", 210841, "2024-07-01") * 100) / 100).toBe(0.81);
  });
  it("is NaN, never Infinity, for a zero or missing count or a bad interval", () => {
    expect(annualGrowth(0, "2020-05-01", 10, "2024-07-01")).toBeNaN();
    expect(annualGrowth(10, "2024-07-01", 10, "2024-07-01")).toBeNaN();
    expect(annualGrowth(10, "x", 12, "2024-07-01")).toBeNaN();
  });
});

describe("censusRows (real data)", () => {
  const data = loadData("data");
  const rows = censusRows(data, "quirino");
  it("lists every census year with a population, newest first, with its date", () => {
    const years = series(data, "quirino", "population").filter((p) => p.value !== null && CENSUS_DATES[p.year]).map((p) => p.year);
    expect(rows.map((r) => r.year)).toEqual([...years].reverse());
    for (const r of rows) expect(r.date).toBe(CENSUS_DATES[r.year]);
  });
  it("marks counts before 2000 as the area as it was then, and has no growth for the first census", () => {
    expect(rows.filter((r) => r.asThen).map((r) => r.year)).toEqual(rows.map((r) => r.year).filter((y) => y < 2000));
    expect(rows.at(-1)!.growth).toBeNull();
    // The province was created in 1971: no growth across counts of other areas (earlier census before 1975).
    expect(rows.filter((r) => r.growth === null).map((r) => r.year)).toEqual([1975, 1970, 1960, 1948, 1939]);
    expect(rows.find((r) => r.year === 1980)!.growth).not.toBeNull();
    expect(rows[0].growth).toBe(0.81);
  });
  it("gives households and people per household where known", () => {
    const r2024 = rows.find((r) => r.year === 2024)!;
    expect(r2024.households).toBe(53373);
    expect(r2024.perHousehold).toBe(3.9);
    // 2020 has no published average: people in households divided by households, one decimal.
    expect(rows.find((r) => r.year === 2020)!.perHousehold).toBe(4.1);
    expect(rows.find((r) => r.year === 1960)!.households).toBeNull();
  });
});

describe("People tab (real data)", () => {
  const html = read("dist", "data-bank/people");
  const doc = docOf(html);
  const data = loadData("data");
  const place = provinceOf(data).id;
  const section = (h: string) => [...doc.querySelectorAll("main section")].find((s) => s.querySelector(":scope > h2")?.textContent === h)!;

  it("has one h1 People and the tab bar with People current", () => {
    expect([...doc.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["People"]);
    expect(doc.querySelectorAll("nav.tab-bar")).toHaveLength(1);
    const current = doc.querySelectorAll('nav.tab-bar [aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent?.trim()).toBe("People");
    expect(current[0].getAttribute("href")).toBe("/data-bank/people/");
  });

  it("gives the 2024 population and the change since 2010 in the lede", () => {
    expect(squash(doc.querySelector(".page-banner .intro")!.textContent)).toContain("210,841");
    expect(squash(doc.querySelector(".page-banner .intro")!.textContent)).toContain("19.3%");
  });

  it("has the sections in order, each a labelled section with its h2", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(HEADINGS);
    for (const h of doc.querySelectorAll("main h2")) {
      const s = h.closest("section")!;
      expect(s.getAttribute("aria-labelledby"), h.textContent!).toBe(h.id);
    }
    const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
    levels.forEach((l, i) => i > 0 && expect(l - levels[i - 1]).toBeLessThanOrEqual(1));
  });

  it("has a census table row for every census year with a population, newest first", () => {
    const table = section("Population at each census").querySelector("table")!;
    const years = Object.keys(CENSUS_DATES)
      .map(Number)
      .filter((y) => series(data, place, "population").some((p) => p.year === y && p.value !== null))
      .sort((a, b) => b - a);
    const cells = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(cells.map((c) => Number(c[0].match(/\d{4}/)![0]))).toEqual(years);
    const row2024 = cells[0];
    expect(row2024).toEqual(["1 July 2024", "210,841", "0.81%", "53,373", "3.9"]);
    expect(cells.find((c) => c[0].endsWith("1939"))![1]).toBe("3,923");
    // No figure for a census is "–" (explained once under the table), not "Data pending"; a fall would use a true minus.
    expect(cells.find((c) => c[0].endsWith("1960"))).toEqual(["15 February 1960", "24,266", "–", "–", "–"]);
    expect(squash(table.textContent)).not.toContain("Data pending");
    expect(squash(table.textContent)).not.toMatch(/-\d/);
    expect(squash(section("Population at each census").textContent)).toContain("A dash (–) means there is no figure for that census.");
  });

  it("says once that old counts cover the area as it was then, and that growth is calculated by this site", () => {
    const text = squash(section("Population at each census").textContent);
    expect(text.match(/as it was then/g)).toHaveLength(1);
    expect(text).toContain("This site calculates the growth each year from the counts and the census dates");
    expect(text).toContain("Quirino became a province in 1971. This site gives growth only between counts of 1975 or later.");
    expect(squash(doc.querySelector("main")!.textContent).match(/as it was then/g)).toHaveLength(1);
  });

  it("ranks Quirino in Cagayan Valley from the five provinces' counts", () => {
    const s = section("Compared with Cagayan Valley");
    const names = [...s.querySelectorAll(".bar-list li .name")].map((n) => squash(n.textContent));
    expect(names).toEqual(["Isabela", "Cagayan", "Nueva Vizcaya", "Quirino", "Batanes"]);
    expect(s.querySelector(".bar-list li.is-highlight .name")!.textContent).toBe("Quirino");
    const text = squash(s.textContent);
    expect(text).toContain("4th of the 5 provinces");
    expect(text).toContain("About 6 of every 100 people");
  });

  it("holds back the national rank: Data pending, no number", () => {
    const s = section("Compared with Cagayan Valley");
    const h3 = [...s.querySelectorAll("h3")].find((h) => /all provinces/.test(h.textContent!))!;
    const block = h3.parentElement!;
    expect(block.querySelector(".pending")).not.toBeNull();
    expect(squash(block.textContent)).not.toMatch(/\b7[34]\b|\b8[23]\b/);
  });

  it("splits the people into the six towns, each linking to its town page", () => {
    const s = section("Of every 100 people, by town");
    const links = [...s.querySelectorAll(".split a")].map((a) => a.getAttribute("href"));
    expect(links.sort()).toEqual(data.places.filter((p) => p.type === "municipality").map((p) => `/towns/${p.id}`).sort());
    expect(squash(s.textContent)).toContain("Diffun");
    expect(squash(s.querySelector("li")!.textContent)).toMatch(/^Diffun 28/);
  });

  it("shows age and sex as a split bar, a pyramid and a table of 18 bands, and says these are people in households", () => {
    const s = section("Age and sex");
    expect(s.querySelector(".split")).not.toBeNull();
    expect(s.querySelectorAll(".pyramid .row:not(.head)")).toHaveLength(18);
    // Centre labels read like the table: oldest on top.
    const mids = [...s.querySelectorAll(".pyramid .row:not(.head) .mid")].map((m) => m.textContent);
    expect([mids[0], mids.at(-1)]).toEqual(["85 and over", "Under 5"]);
    const table = [...s.querySelectorAll("table")].find((t) => [...t.querySelectorAll("thead th")].map((th) => squash(th.textContent)).join("|") === "Age|People|Men|Women")!;
    expect(table).toBeDefined();
    const rows = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows[0]).toEqual(["Under 5", "15,969", "8,301", "7,668"]);
    expect(rows).toHaveLength(19);
    expect(rows.at(-1)).toEqual(["All ages", "210,616", "108,457", "102,159"]);
    expect(squash(s.textContent)).toContain("people who live in households");
  });

  it("shows the voters' list by sex and age, and says it is not the population", () => {
    const s = section("Registered voters");
    expect(s.querySelector(".split")).not.toBeNull();
    expect(s.querySelectorAll(".bar-list li")).toHaveLength(5);
    const rows = [...s.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows.find((r) => r[0] === "35 to 49")).toEqual(["35 to 49", "36,363", "19,934", "16,429"]);
    expect(rows.at(-1)).toEqual(["All ages", "130,307", "67,618", "62,689"]);
    const text = squash(s.textContent);
    expect(text).toContain("23 January 2025");
    expect(text).toContain("not the population");
  });

  it("lists households from 2015, with 2015 from PSA's 2015 Census Facts and Figures", () => {
    const s = section("Households");
    const rows = [...s.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows).toEqual([
      ["2024", "210,616", "53,373", "3.9"],
      ["2020", "203,530", "49,546", "4.1"],
      // 188,724 / 43,506 = 4.338, worked out by the page (PSA prints 4.34).
      ["2015", "188,724", "43,506", "4.3"],
    ]);
    expect(squash(s.textContent)).toContain("The number of people in households is a little less than the population.");
  });

  it("draws no chart library, no download, never says official", () => {
    expect(html).not.toContain("data-chart");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    expect(doc.body.textContent).not.toMatch(/official/i);
    expect(doc.body.textContent).not.toMatch(/\bNaN\b|undefined/);
  });

  it("links every source mark to an entry of the list, and every entry is used", () => {
    const marks = [...doc.querySelectorAll(".ref a")].map((a) => a.getAttribute("href")!.slice(1));
    expect(marks.length).toBeGreaterThan(5);
    for (const id of marks) expect(doc.getElementById(id), id).not.toBeNull();
    const items = [...section("Sources for this page").querySelectorAll("ol.refs > li")].map((li) => li.id);
    expect(items.length).toBeGreaterThan(3);
    for (const id of items) expect(marks, id).toContain(id);
    // Every source shown on the page is in the numbered list: no block names its source in a note of its own.
    expect(doc.querySelectorAll("main .source-note")).toHaveLength(0);
    for (const fig of doc.querySelectorAll("main .key-figure")) {
      if (!fig.querySelector(".pending")) expect(fig.querySelector(".year .ref a"), fig.textContent!).not.toBeNull();
    }
    // Every entry gives its licence and the years it supplies.
    for (const li of section("Sources for this page").querySelectorAll("ol.refs > li")) {
      expect(li.textContent).toMatch(/Licence:/);
      expect(li.textContent).toMatch(/\d{4}/);
    }
  });

  // Review Focus 1: nothing the old People and Other figures pages showed is lost.
  it("shows every social and other indicator, by its section or its label", () => {
    const bySection: Record<string, string> = {
      population: "Population at each census",
      households: "Households",
      persons_per_household: "Households",
      household_population: "Households",
      population_rank_ph: "Compared with Cagayan Valley",
      province_count_ph: "Compared with Cagayan Valley",
      population_share_province: "Of every 100 people, by town",
      age_under15_count: "Age and sex",
      age_15_64_count: "Age and sex",
      age_65plus_count: "Age and sex",
      registered_voters: "Registered voters",
      births_registered: "Births and deaths",
      deaths_registered: "Births and deaths",
      infant_deaths_registered: "Births and deaths",
      maternal_deaths_registered: "Births and deaths",
    };
    // What in its section shows the indicator itself.
    const heads = (s: Element) => [...s.querySelectorAll("thead th")].map((th) => squash(th.textContent));
    const labels = (s: Element) => [...s.querySelectorAll(".split .lab, .key-figure .label")].map((l) => squash(l.textContent));
    const figure = (label: string) => (s: Element) => labels(s).includes(label);
    const rankBlock = (s: Element) => [...s.querySelectorAll("h3")].some((h) => h.textContent === "Rank among all provinces of the Philippines" && h.parentElement!.querySelector(".pending, .ref") !== null);
    const SHOWS: Record<string, (s: Element) => boolean> = {
      population: (s) => heads(s).includes("Population") && s.querySelectorAll("tbody tr").length > 10,
      households: (s) => heads(s).includes("Households"),
      persons_per_household: (s) => heads(s).includes("People per household"),
      household_population: (s) => heads(s).includes("People in households"),
      population_rank_ph: rankBlock,
      province_count_ph: rankBlock,
      population_share_province: (s) => s.querySelectorAll(".split a[href^='/towns/']").length === 6,
      age_under15_count: figure("Under 15"),
      age_15_64_count: figure("15 to 64"),
      age_65plus_count: figure("65 and over"),
      registered_voters: (s) => [...s.querySelectorAll("tbody tr")].some((tr) => [...tr.children].map((c) => squash(c.textContent)).join(" ").startsWith("All ages 130,307")),
      births_registered: figure("Births"),
      deaths_registered: figure("Deaths"),
      infant_deaths_registered: figure("Infant deaths"),
      maternal_deaths_registered: figure("Maternal deaths"),
    };
    const shown = data.indicators.filter((i) => ["social", "other"].includes(i.category) && !ON_HOLD_INDICATORS.includes(i.id));
    expect(shown.length).toBeGreaterThan(15);
    for (const ind of shown) {
      if (bySection[ind.id]) {
        expect(section(bySection[ind.id]), ind.id).toBeDefined();
        expect(SHOWS[ind.id](section(bySection[ind.id])), ind.id).toBe(true);
      } else expect(squash(section("More figures").textContent), ind.id).toContain(ind.label);
    }
  });
});

describe("People tab without the new data (fixture builds)", () => {
  // Review Focus 5: no age-sex.csv, no voters.csv, no other provinces.
  for (const root of ["dist-fixture", "dist-pending"]) {
    it(`${root}: renders with pending blocks and no NaN or undefined`, () => {
      const doc = docOf(read(root, "data-bank/people"));
      const section = (h: string) => [...doc.querySelectorAll("main section")].find((s) => s.querySelector(":scope > h2")?.textContent === h)!;
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      for (const h of ["Age and sex", "Registered voters", "Compared with Cagayan Valley"]) {
        expect(section(h).querySelector(".pending"), h).not.toBeNull();
      }
      expect(doc.body.textContent).not.toMatch(/\bNaN\b|undefined|Infinity/);
      expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    });
  }

  it("dist-fixture: shows each census year with its own source and licence in the list", () => {
    const doc = docOf(read("dist-fixture", "data-bank/people"));
    const rows = [...doc.querySelectorAll("main section table")][0].querySelectorAll("tbody tr");
    expect([...rows].map((r) => squash(r.children[1].textContent))).toEqual(["300", "200", "100"]);
    const refs = [...doc.querySelectorAll("ol.refs > li")].map((li) => squash(li.textContent));
    const test = refs.find((t) => t.includes("Test Source"))!;
    expect(test).toContain("2010, 2020");
    expect(test).toContain("Test licence");
    const other = refs.find((t) => t.includes("Other Source"))!;
    expect(other).toContain("2015");
    expect(other).toContain("Other licence");
    expect(doc.querySelector('ol.refs a[href="https://example.org/other"]')?.textContent).toBe("Other Source");
    expect(doc.querySelector('ol.refs a[href="https://example.org/source"]')?.textContent).toBe("Test Source");
    // A census with households only: the households table shows it, the rest pending.
    const hh = [...doc.querySelectorAll("main section")].find((x) => x.querySelector("h2")?.textContent === "Households")!;
    const rows2 = [...hh.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows2).toEqual([["2020", "Data pending", "55", "Data pending"], ["2015", "Data pending", "Data pending", "Data pending"]]);
  });

  it("dist-fixture: a text indicator with a stray number is pending, with no number", () => {
    const doc = docOf(read("dist-fixture", "data-bank/people"));
    const s = [...doc.querySelectorAll("main section")].find((x) => x.querySelector("h2")?.textContent === "More figures")!;
    const item = [...s.querySelectorAll("li")].find((li) => li.textContent!.includes("Governor"))!;
    expect(squash(item.textContent)).toBe("Governor: Data pending");
  });
});

// Review Focus 3: the old addresses land on the People tab.
describe("old People and Other figures addresses", () => {
  for (const path of ["data-bank/social", "data-bank/other"]) {
    it(`${path} forwards to /data-bank/people/`, () => {
      expect(existsSync(`dist/${path}/index.html`)).toBe(true);
      const doc = docOf(read("dist", path));
      expect(doc.querySelector('meta[http-equiv="refresh"]')?.getAttribute("content")).toMatch(/url=\/data-bank\/people\/$/);
    });
  }
});

describe("menus point at the People tab", () => {
  const data = loadData("data");
  it("the Data menu lists People at /data-bank/people/ and no Other figures", () => {
    const nav = buildNav(site.nav, data);
    const group = nav.find((n) => n.label === "Data" && "items" in n) as { items: { label: string; href: string }[] };
    expect(group.items.find((i) => i.label === "People")?.href).toBe("/data-bank/people/");
    expect(group.items.map((i) => i.label)).not.toContain("Other figures");
    expect(group.items.some((i) => /\/data-bank\/(social|other)\b/.test(i.href))).toBe(false);
  });
  it("the home People tile goes to /data-bank/people", () => {
    expect(HOME_TILES.find((t) => t.title === "People")?.href).toBe("/data-bank/people");
  });
  it("the Data Bank index has one People card at the tab, counting social and other indicators, and no Other card", () => {
    const doc = docOf(read("dist", "data-bank"));
    const a = doc.querySelector('main ul.entries a[href="/data-bank/people/"]')!;
    expect(a.textContent).toBe("People");
    const count = data.indicators.filter((i) => ["social", "other"].includes(i.category) && !ON_HOLD_INDICATORS.includes(i.id)).length;
    expect(a.closest("li")!.textContent).toContain(`${count} indicators`);
    expect(doc.querySelector('main a[href="/data-bank/other"]')).toBeNull();
    expect(doc.querySelector('main a[href="/data-bank/social"]')).toBeNull();
  });
});

describe("Sources page counts the age and voter rows", () => {
  it("credits each band row to its source, so no People source reads 'Not used for figures.'", () => {
    const doc = docOf(read("dist", "sources"));
    const data = loadData("data");
    const entry = (id: string) => squash(doc.getElementById(id)!.textContent);
    const obs = (id: string) => data.observations.filter((o) => o.source === id && o.value !== null).length;
    // 18 age bands and 5 voter bands
    expect(entry("psa-openstat-age-2024")).toContain(`Supplies ${obs("psa-openstat-age-2024") + 18} figures`);
    expect(entry("comelec-2025-nle-voters")).toContain(`Supplies ${obs("comelec-2025-nle-voters") + 5} figures`);
  });
  it("credits geoBoundaries for the map outlines, not 'Not used for figures.'", () => {
    const li = squash(docOf(read("dist", "sources")).querySelector("li#geoboundaries-phl-adm3")!.textContent);
    expect(li).toContain("Supplies the map outlines on this site.");
    const ocha = squash(docOf(read("dist", "sources")).querySelector("li#ocha-cod-ab-phl")!.textContent);
    expect(ocha).toContain("Supplies the map outlines on this site.");
    expect(li).not.toContain("Not used for figures.");
  });
});

describe("KeyFigure", () => {
  const data = {
    places: [{ id: "p", name: "P", type: "province", psgc: "" }],
    indicators: [{ id: "deaths", category: "social", label: "Deaths", unit: "persons", decimals: 0, glossary_id: "" }],
    sources: [{ id: "s", name: "S", url: "https://example.org/s", licence: "L" }],
    images: [],
    observations: [{ place: "p", indicator: "deaths", year: 2024, value: 1, source: "s", licence: "L" }],
  };
  const render = async (props: Record<string, unknown>) =>
    docOf(await (await AstroContainer.create()).renderToString(KeyFigure, { props: { label: "Maternal deaths", place: "p", indicator: "deaths", data, ...props } }));
  it("says 1 person, not 1 persons", async () => {
    expect(squash((await render({})).querySelector(".value")!.textContent)).toBe("1 person");
  });
  it("with source marks, shows the year and the marks instead of a source note", async () => {
    const doc = await render({ refs: [4] });
    expect(squash(doc.querySelector(".year")!.textContent)).toBe("2024 [4]");
    expect(doc.querySelector(".year a")!.getAttribute("href")).toBe("#ref-4");
    expect(doc.querySelector(".source-note")).toBeNull();
  });
});
