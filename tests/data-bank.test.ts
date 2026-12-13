import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { site } from "../src/config/site";
import { ECONOMY, ECONOMY_INDUSTRY_PREFIX, ECONOMY_LOCAL_GOVERNMENT } from "../src/config/shown";
import { formatValue, latest, loadData, provinceOf, series } from "../src/lib/data";
import EconomySections from "../src/components/EconomySections.astro";
import VitalSections from "../src/components/VitalSections.astro";

const CATEGORIES = ["economic", "social", "infrastructure", "environmental", "institutional", "other"];
const ECONOMY_HEADINGS = [
  "Key figures",
  "Size of the economy",
  "Growth",
  "Per person",
  "Where the money comes from",
  "Poverty",
  "Farming",
  "Local government money",
];
const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;

for (const [name, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-fixture)", "dist-fixture"],
] as const) {
  describe(`data bank, ${name}`, () => {
    it("index has one h1 and six category links with counts", () => {
      const doc = page(root, "data-bank");
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelector("h1")?.textContent).toBe("Data Bank");
      for (const c of CATEGORIES) {
        const a = doc.querySelector(`main a[href="/data-bank/${c}"]`);
        expect(a, c).not.toBeNull();
        expect(a!.closest("li")!.textContent).toMatch(/\d+ indicators?/);
      }
      expect(doc.querySelectorAll("main ul:not(.tab-bar ul) a")).toHaveLength(6);
    });

    it("builds six category pages, each with one h1 and ordered headings", () => {
      for (const c of CATEGORIES) {
        const doc = page(root, `data-bank/${c}`);
        expect(doc.querySelectorAll("h1"), c).toHaveLength(1);
        const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
        levels.forEach((l, i) => {
          if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
        });
        expect(doc.querySelector("title")?.textContent).toContain(site.name);
      }
    });

    it("has no download attribute on any data bank page", () => {
      for (const p of ["data-bank", ...CATEGORIES.map((c) => `data-bank/${c}`)]) {
        expect(page(root, p).querySelectorAll("[download]"), p).toHaveLength(0);
      }
    });
  });
}

describe("data bank, no-data build", () => {
  it("shows exactly one pending notice per category page", () => {
    for (const c of CATEGORIES) {
      const doc = page("dist-pending", `data-bank/${c}`);
      expect(doc.querySelectorAll(".pending"), c).toHaveLength(1);
      expect(doc.querySelectorAll("table"), c).toHaveLength(0);
    }
  });
});

describe("economy page without figures", () => {
  it("lists the indicator names under one pending notice, like any other category", () => {
    const doc = page("dist-pending", "data-bank/economic");
    expect(doc.querySelector("h1")?.textContent).toBe("Economy");
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(["Indicators"]);
    expect(doc.querySelectorAll("main .indicator-names li").length).toBeGreaterThan(0);
    expect(doc.querySelectorAll(".key-figure")).toHaveLength(0);
  });
});

describe("data bank, fixture build", () => {
  it("renders values with source and year, as chart+table or table", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const tables = [...doc.querySelectorAll("table")];
    expect(tables.length).toBeGreaterThanOrEqual(2);
    expect(doc.querySelector("table caption")?.textContent).toBe("Population");
    expect(doc.body.textContent).toContain("300 persons");
    expect(doc.body.textContent).toContain("55 households");
    expect(doc.querySelectorAll(".chart")).toHaveLength(1);
    const notes = [...doc.querySelectorAll(".source-note")];
    expect(notes.some((n) => n.querySelector('a[href="https://example.org/source"]'))).toBe(true);
    // the indicator without values is a pending entry inside a category that has data
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(1);
  });

  it("shows the source of EACH year of a series, with its licence", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const block = [...doc.querySelectorAll(".indicator")].find((b) => b.querySelector("h3")?.textContent === "Population")!;
    const notes = [...block.querySelectorAll(".source-note")].map((n) => n.textContent!);
    expect(notes).toHaveLength(2);
    const test = notes.find((t) => t.includes("Test Source"))!;
    expect(test).toContain("2010");
    expect(test).toContain("2020");
    expect(test).not.toContain("2015");
    expect(test).toContain("Test licence");
    const other = notes.find((t) => t.includes("Other Source"))!;
    expect(other).toContain("2015");
    expect(other).toContain("Other licence");
    expect(block.querySelector('a[href="https://example.org/other"]')).not.toBeNull();
  });

  it("shows the source and licence of a single-year indicator", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const block = [...doc.querySelectorAll(".indicator")].find((b) => b.querySelector("h3")?.textContent === "Households")!;
    const note = block.querySelector(".source-note")!;
    expect(note.textContent).toContain("Test Source");
    expect(note.textContent).toContain("2020");
    expect(note.textContent).toContain("Test licence");
  });

  it("lists every indicator name on an all-pending category page, so the card count is true", () => {
    const doc = page("dist-fixture", "data-bank/infrastructure");
    const names = [...doc.querySelectorAll("main .indicator-names li")].map((li) => li.textContent!.trim());
    expect(names).toEqual(["Schools: Data pending", "Hospitals: Data pending"]);
    expect(doc.querySelectorAll(".pending")).toHaveLength(1);
  });

  it("never renders a source note or number for a text-unit indicator with a stray numeric row", () => {
    const doc = page("dist-fixture", "data-bank/social");
    const h3 = [...doc.querySelectorAll("h3")].find((h) => h.textContent === "Governor")!;
    const block = h3.closest(".indicator")!;
    expect(block.querySelector(".pending")?.textContent).toBe("Data pending");
    expect(block.querySelector(".source-note")).toBeNull();
    expect(block.querySelector("table")).toBeNull();
    expect(block.textContent).not.toMatch(/\d/);
  });

  it("shows one pending notice for an all-empty category, none per indicator", () => {
    const doc = page("dist-fixture", "data-bank/infrastructure");
    expect(doc.querySelectorAll(".pending")).toHaveLength(1);
    expect(doc.querySelectorAll("table")).toHaveLength(0);
  });

  it("treats a category of text-only or empty indicators as one pending notice", () => {
    for (const c of ["economic", "institutional", "other"]) {
      const doc = page("dist-fixture", `data-bank/${c}`);
      expect(doc.querySelectorAll(".pending"), c).toHaveLength(1);
      expect(doc.body.textContent).not.toMatch(/\bNaN\b/);
    }
  });

  it("shows the newest annual rainfall as a key figure, with months and other figures pending", () => {
    const doc = page("dist-fixture", "data-bank/environmental");
    expect(doc.querySelectorAll(".chart")).toHaveLength(0);
    expect(doc.body.textContent).toContain("2,200 mm");
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThan(0);
  });

  it("index counts indicators from the data", () => {
    const doc = page("dist-fixture", "data-bank");
    const li = doc.querySelector('main a[href="/data-bank/social"]')!.closest("li")!;
    // the fixture has 4 social indicators; age_under15_pct is on hold (config/shown.ts) and not counted
    expect(li.textContent).toContain("3 indicators");
    const other = doc.querySelector('main a[href="/data-bank/other"]')!.closest("li")!;
    expect(other.textContent).toContain("0 indicators");
  });
});

describe("page CSS", () => {
  it("uses token variables only (no literal minmax widths, px borders or hex colours)", () => {
    for (const f of [
      "src/pages/index.astro",
      "src/pages/data-bank/index.astro",
      "src/pages/data-bank/[category].astro",
      "src/pages/data-bank/economic.astro",
      "src/components/CategoryList.astro",
      "src/components/SiteHeader.astro",
    ]) {
      const src = readFileSync(f, "utf8");
      const css = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b\d+px\b/);
      expect(css, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});

describe("section headings are unchanged by the page banner", () => {
  it("Data Bank and every category", () => {
    const check = (path: string, sections: string[]) => {
      const doc = page("dist", path);
      expect(doc.querySelector(".page-banner h1"), path).not.toBeNull();
      expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent), path).toEqual(sections);
    };
    check("data-bank", ["Categories"]);
    for (const c of CATEGORIES.filter((c) => c !== "economic" && c !== "social" && c !== "environmental")) check(`data-bank/${c}`, ["Indicators"]);
    // The population sections keep their place; Births and deaths follows them.
    check("data-bank/social", ["Indicators", "Births and deaths"]);
    check("data-bank/economic", ECONOMY_HEADINGS);
    check("data-bank/environmental", ["Key figures", "Rain and temperature through the year", "Height above sea level", "Know your hazards", "Not yet available"]);
  });
});

describe("economy page (real data)", () => {
  const data = loadData("data");
  const place = provinceOf(data).id;
  const doc = page("dist", "data-bank/economic");
  const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const section = (heading: string) =>
    [...doc.querySelectorAll("main > section")].find((s) => s.querySelector("h2")?.textContent === heading)!;
  const rowsOf = (caption: string) => {
    const table = [...doc.querySelectorAll("table")].find((t) => t.querySelector("caption")?.textContent === caption)!;
    expect(table, caption).toBeDefined();
    return [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
  };

  it("has four key figures with the given labels", () => {
    expect([...section("Key figures").querySelectorAll(".key-figure .label")].map((l) => l.textContent)).toEqual([
      "Size of the economy",
      "Per person",
      "Growth in a year",
      "People below the poverty line",
    ]);
  });

  it.each([
    [0, "gdp_current_php"],
    [1, "gdp_per_person_php"],
    [2, "gdp_growth_pct"],
    [3, "poverty_incidence_pct"],
  ])("key figure %i shows the latest %s, its source, year and licence", (index, id) => {
    const point = latest(data, place, id)!;
    const figure = section("Key figures").querySelectorAll(".key-figure")[index];
    expect(squash(figure.querySelector(".value")!.textContent)).toBe(formatValue(point.value, id, data));
    expect(figure.querySelector(".year")!.textContent).toBe(String(point.year));
    const note = squash(figure.querySelector(".source-note")!.textContent);
    expect(note).toContain(data.sources.find((s) => s.id === point.source)!.short_name);
    expect(note).toContain(String(point.year));
    expect(note).toContain("Licence: none stated by PSA");
  });

  it("explains each measure in the given words", () => {
    for (const [heading, sentence] of [
      ["Size of the economy", "Everything produced in Quirino in a year (gross domestic product), in the money of that year."],
      ["Growth", "How much more was produced than the year before, after removing price rises."],
      ["Poverty", "The share of people whose income is too low to cover basic food and other needs."],
      ["Per person", "The size of the economy divided by the number of people, in the money of that year."],
      ["Poverty", "PSA advises caution with some of its earlier poverty estimates for Quirino, which are less precise."],
    ]) {
      expect([...section(heading).querySelectorAll("p")].map((p) => squash(p.textContent)), heading).toContain(sentence);
    }
  });

  it("never says 'current prices', 'constant prices' or 'official', source citations included", () => {
    expect(doc.querySelector("main")!.textContent).not.toMatch(/current prices|constant (2018 )?prices|official/i);
  });

  it("charts six series, each with its table and a source with year and licence", () => {
    const blocks = [...doc.querySelectorAll(".chart-with-table")].filter((b) => b.querySelector("[data-chart]"));
    expect(blocks.map((b) => b.querySelector("h3")!.textContent)).toEqual([
      "Gross domestic product by year",
      "Change from the year before",
      "Gross domestic product per person, by year",
      "Share of people below the poverty line",
      "Rice (palay) harvest",
      "Corn harvest",
    ]);
    for (const b of blocks) {
      expect(b.querySelector("table")).not.toBeNull();
      const note = squash(b.querySelector(".source-note")!.textContent);
      expect(note).toMatch(/Source: .*\d{4}\. Licence: No licence stated by PSA; attributed to PSA/);
    }
  });

  it("gives the harvest years as a range that cannot read as the years left out", () => {
    const years = series(data, place, "palay_production_t").map((p) => p.year);
    const block = [...doc.querySelectorAll(".chart-with-table")].find((b) => b.querySelector("h3")!.textContent === "Rice (palay) harvest")!;
    expect(squash(block.querySelector(".source-note")!.textContent)).toContain(
      `This site leaves out the year still under way. Years: ${years[0]}–${years.at(-1)}. Licence:`,
    );
  });

  it("shows the 2020 growth with its minus sign", () => {
    const row = rowsOf("Change from the year before").find((r) => r[0] === "2020")!;
    expect(row[1]).toMatch(/^-\d+\.\d%$/);
  });

  it("lists every harvest year, newest first, and none for the year of the last check", () => {
    const thisYear = Number(readFileSync("data/last-checked.txt", "utf8").slice(0, 4));
    for (const [id, caption] of [
      ["palay_production_t", "Rice (palay) harvest"],
      ["corn_production_t", "Corn harvest"],
    ]) {
      const years = rowsOf(caption).map((r) => Number(r[0]));
      const inData = series(data, place, id).map((p) => p.year);
      expect(years).toEqual([...inData].reverse());
      expect(years[0]).toBeLessThan(thisYear);
      // The chart still runs from the oldest year to the newest.
      const block = [...doc.querySelectorAll(".chart-with-table")].find((b) => b.querySelector("h3")!.textContent === caption)!;
      expect(JSON.parse(block.querySelector("[data-chart]")!.getAttribute("data-chart")!).labels).toEqual(inData.map(String));
    }
  });

  it("says the harvest tables go further back than what first shows", () => {
    const first = series(data, place, "palay_production_t")[0].year;
    expect([...section("Farming").querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
      `The tables list the newest year first. Scroll inside a table to see earlier years, back to ${first}.`,
    );
  });

  it("keeps the oldest year first in the other tables", () => {
    const years = rowsOf("Gross domestic product by year").map((r) => Number(r[0]));
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it("lists the 16 industries of the latest year, largest first, in a sortable table with one source", () => {
    const s = section("Where the money comes from");
    const table = s.querySelector("table")!;
    expect(table.hasAttribute("data-sortable")).toBe(true);
    expect([...table.querySelectorAll("thead th")].map((th) => squash(th.textContent))).toEqual(["Industry", "PHP million"]);
    const rows = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows).toHaveLength(16);
    const values = rows.map((r) => Number(r[1].replaceAll(",", "")));
    expect(values).toEqual([...values].sort((a, b) => b - a));
    const industries = data.indicators.filter((i) => i.id.startsWith("gdp_industry_"));
    expect(rows.map((r) => r[0]).sort()).toEqual(industries.map((i) => i.label).sort());
    const year = latest(data, place, industries[0].id)!.year;
    expect(table.querySelector("caption")!.textContent).toContain(String(year));
    const notes = s.querySelectorAll(".source-note");
    expect(notes).toHaveLength(1);
    expect(squash(notes[0].textContent)).toContain(`. Year: ${year}. Licence: No licence stated by PSA`);
  });

  it("shows local government money as pending", () => {
    const s = section("Local government money");
    expect([...s.querySelectorAll("h3")].map((h) => h.textContent)).toEqual([
      "Local government income",
      "Local government expenditure",
      "Income class",
    ]);
    expect([...s.querySelectorAll(".pending")].map((p) => p.textContent)).toEqual(Array(3).fill("Data pending"));
    expect(s.querySelector("table")).toBeNull();
  });

  it("shows every economic indicator the pending report counts", () => {
    const listed: string[] = [...Object.values(ECONOMY), ...ECONOMY_LOCAL_GOVERNMENT];
    for (const i of data.indicators.filter((i) => i.category === "economic")) {
      expect(listed.includes(i.id) || i.id.startsWith(ECONOMY_INDUSTRY_PREFIX), i.id).toBe(true);
    }
  });
});

describe("economy sections with only some figures", () => {
  it("shows the pending notice in place of each missing series and of the industry table", async () => {
    const full = loadData("data");
    const data = { ...full, observations: full.observations.filter((o) => o.indicator === "gdp_current_php") };
    const container = await AstroContainer.create();
    const html = await container.renderToString(EconomySections, { props: { data } });
    const doc = new JSDOM(html).window.document;
    expect([...doc.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(ECONOMY_HEADINGS);
    expect(doc.querySelectorAll("[data-chart]")).toHaveLength(1);
    expect(doc.querySelectorAll("table")).toHaveLength(1);
    // 3 key figures, growth, per person, industries, poverty, 2 harvests, 3 local government
    expect(doc.querySelectorAll(".pending")).toHaveLength(12);
    expect(html).not.toMatch(/NaN|undefined/);
    // The caution is about figures on show, so it goes when there are none.
    expect(doc.body.textContent).not.toContain("PSA advises caution");
  });
});

describe("People page, births and deaths (real data)", () => {
  const data = loadData("data");
  const place = provinceOf(data).id;
  const doc = page("dist", "data-bank/social");
  const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const section = (heading: string) =>
    [...doc.querySelectorAll("main > section")].find((s) => s.querySelector("h2")?.textContent === heading)!;
  const vital = section("Births and deaths");
  const rowsOf = (caption: string) => {
    const table = [...vital.querySelectorAll("table")].find((t) => t.querySelector("caption")?.textContent === caption)!;
    expect(table, caption).toBeDefined();
    return [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
  };
  const towns = data.places.filter((p) => p.type === "municipality").sort((a, b) => a.name.localeCompare(b.name));

  it("comes after the existing sections, which keep their order", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(["Indicators", "Births and deaths"]);
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
  });

  it("lists the births and deaths indicators once, not again in the general list", () => {
    const indicators = doc.querySelector("main section[aria-labelledby='indicators-heading']")!;
    for (const label of ["Registered births", "Registered deaths", "Registered infant deaths", "Registered maternal deaths"]) {
      expect(squash(indicators.textContent), label).not.toContain(label);
    }
    expect(squash(indicators.textContent)).toContain("Population");
  });

  it("has four key figures equal to the latest observations, with source and year", () => {
    const figures = [...vital.querySelectorAll(".key-figure")];
    expect(figures.map((f) => f.querySelector(".label")!.textContent)).toEqual(["Births", "Deaths", "Infant deaths", "Maternal deaths"]);
    ["births_registered", "deaths_registered", "infant_deaths_registered", "maternal_deaths_registered"].forEach((id, i) => {
      const point = latest(data, place, id)!;
      expect(squash(figures[i].querySelector(".value")!.textContent)).toBe(formatValue(point.value, id, data));
      expect(figures[i].querySelector(".year")!.textContent).toBe(String(point.year));
      const note = squash(figures[i].querySelector(".source-note")!.textContent);
      expect(note).toContain(data.sources.find((s) => s.id === point.source)!.short_name);
      expect(note).toContain("Licence: none stated by PSA");
    });
  });

  it("says that late registration can raise the latest year", () => {
    expect([...vital.querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
      "These are births and deaths registered with PSA. Some are registered late, so the latest year can still rise.",
    );
  });

  it("charts births and deaths for every year from 2013 to the latest, with no gap", () => {
    const last = latest(data, place, "births_registered")!.year;
    const rows = rowsOf("Births and deaths each year");
    // The table lists the newest year first so the latest years are not hidden in the scrolling box.
    expect(rows.map((r) => r[0])).toEqual(Array.from({ length: last - 2013 + 1 }, (_, i) => String(last - i)));
    const spec = JSON.parse(vital.querySelector("[data-chart]")!.getAttribute("data-chart")!);
    expect(spec.labels).toEqual(Array.from({ length: last - 2013 + 1 }, (_, i) => String(2013 + i)));
    expect(spec.datasets).toHaveLength(2);
    expect(spec.datasets.every((d: { data: unknown[] }) => d.data.every((v) => v !== null))).toBe(true);
    const births = series(data, place, "births_registered").find((p) => p.year === 2013)!;
    expect(rows[rows.length - 1][1]).toBe(births.value!.toLocaleString("en-US"));
    expect(rows.flat().join(" ")).not.toContain("persons");
    expect(vital.querySelector("table")!.textContent).toContain("Registered births (persons)");
  });

  it("says the table lists the newest year first and scrolls back to 2013", () => {
    expect([...vital.querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
      "The table lists the newest year first. Scroll inside the table to see earlier years, back to 2013.",
    );
  });

  it("has a sortable town table of six towns in name order with the imported values", () => {
    const year = latest(data, towns[0].id, "births_registered")!.year;
    const table = vital.querySelector("table[data-sortable]")!;
    expect(table.querySelector("caption")!.textContent).toBe(`Births and deaths by town, ${year}`);
    expect([...table.querySelectorAll("thead th")].map((t) => squash(t.textContent))).toEqual([
      "Town",
      "Births",
      "Deaths",
      "Infant deaths",
      "Maternal deaths",
    ]);
    const rows = rowsOf(`Births and deaths by town, ${year}`);
    expect(rows.map((r) => r[0])).toEqual(towns.map((t) => t.name));
    expect(rows).toHaveLength(6);
    const cab = rows.find((r) => r[0] === "Cabarroguis")!;
    const num = (id: string) => String(series(data, "cabarroguis", id).find((p) => p.year === year)!.value);
    expect(cab[1]).toBe(num("births_registered"));
    expect(cab[1]).toBe("482");
    expect(cab[2]).toBe(num("deaths_registered"));
    expect(cab[3]).toBe(num("infant_deaths_registered"));
  });

  it("shows a maternal-deaths value of 0 as 0, not pending", () => {
    const year = latest(data, towns[0].id, "births_registered")!.year;
    const rows = rowsOf(`Births and deaths by town, ${year}`);
    expect(rows.some((r) => r[4] === "0")).toBe(true);
    expect(rows.every((r) => r.every((c) => c !== "Data pending"))).toBe(true);
  });

  it("credits the births and the deaths source of the town table", () => {
    const notes = [...vital.querySelectorAll(".source-note:not(.compact)")].map((n) => squash(n.textContent));
    expect(notes.some((n) => n.includes("registered births") && n.includes("No licence stated by PSA"))).toBe(true);
    expect(notes.some((n) => n.includes("registered deaths") && n.includes("No licence stated by PSA"))).toBe(true);
    // The year belongs to the table above, so it reads "Year: 2024", not as the end of the source name.
    const year = latest(data, towns[0].id, "births_registered")!.year;
    const townNotes = [...vital.querySelectorAll(":scope > .source-note")].map((n) => squash(n.textContent));
    expect(townNotes).toHaveLength(2);
    for (const n of townNotes) {
      expect(n).toContain(`Year: ${year}`);
      expect(n).not.toContain(`under way, ${year}`);
    }
  });
});

describe("Births and deaths sections with missing figures", () => {
  it("shows the pending notice in place of each missing figure", async () => {
    const full = loadData("data");
    const data = { ...full, observations: full.observations.filter((o) => o.indicator === "births_registered" && o.place === "quirino") };
    const container = await AstroContainer.create();
    const html = await container.renderToString(VitalSections, { props: { data } });
    const doc = new JSDOM(html).window.document;
    expect(doc.querySelectorAll(".key-figure .pending")).toHaveLength(3);
    expect(html).not.toMatch(/NaN|undefined/);
  });
});
