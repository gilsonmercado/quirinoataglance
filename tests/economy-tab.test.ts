import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { latest, loadData, provinceOf, series } from "../src/lib/data";
import { buildNav } from "../src/lib/nav";
import { site } from "../src/config/site";
import { TABS } from "../src/config/tabs";
import { ECONOMY_INDUSTRY_PREFIX } from "../src/config/shown";
import { PHRASAL } from "./setup/ste";

const docOf = (root: string, path: string) => new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const data = loadData("data");
const province = provinceOf(data).id;

const HEADINGS = [
  "Key figures",
  "Size and growth",
  "Per person",
  "Where the money comes from",
  "Poverty",
  "Farming",
  "Provincial government money",
  "Sources for this page",
];
const IDS = ["figures-heading", "size-heading", "per-person-heading", "industries-heading", "poverty-heading", "farming-heading", "government-heading"];
const section = (d: Document, id: string) => d.querySelector(`[aria-labelledby="${id}"]`)!;

describe("Economy tab, real build", () => {
  const doc = docOf("dist", "data-bank/economy");
  const html = readFileSync("dist/data-bank/economy/index.html", "utf8");
  const text = squash(doc.body.textContent);

  it("has one h1 and the tab bar with Economy current", () => {
    expect([...doc.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["Economy"]);
    expect(doc.querySelector('nav.tab-bar [aria-current="page"]')?.textContent?.trim()).toBe("Economy");
  });
  it("has the sections in order, each labelled", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(HEADINGS);
    for (const s of doc.querySelectorAll("main section")) expect(s.getAttribute("aria-labelledby")).toBeTruthy();
  });
  it("shows the key numbers and a lede from the data", () => {
    expect(text).toContain("28,506");
    expect(text).toContain("134,518");
    expect(text).toContain("10.2");
    expect(squash(doc.querySelector(".page-banner .intro")!.textContent)).toBe(
      "The size of the economy was 28,506 million pesos in 2025. In 2025, the size of the economy increased by 6.3%. This growth does not include price increases.",
    );
    // The size is in the money of the year; the growth is not. The lede and the bar note must say so.
    expect(squash(section(doc, "size-heading").textContent)).toContain("This growth does not include price increases.");
    const labels = [...section(doc, "figures-heading").querySelectorAll(".key-figure .label")].map((l) => l.textContent);
    expect(labels).toEqual(["Size of the economy", "Per person", "Growth in a year", "People below the poverty line"]);
  });
  it("loads no chart library, canvas or script chart; no NaN, undefined or official", () => {
    expect(html).not.toContain("data-chart");
    expect(html).not.toContain("<canvas");
    expect(html.toLowerCase()).not.toContain("chart.js");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
    expect(text).not.toMatch(/\bNaN\b|undefined|\[object/);
    expect(text).not.toMatch(/official/i);
  });

  // Review Focus 1: growth below zero is a minus sign in the table and a bar below the zero line.
  it("writes the rice line chart end values with the decimals of the indicator, like the table", () => {
    const ends = squash(section(doc, "farming-heading").querySelector(".line .ends")!.textContent);
    expect(ends).toContain("113,403");
    expect(ends).not.toContain("113,403.47");
  });
  it("shows 2020 growth with a minus sign in the table", () => {
    const table = [...doc.querySelectorAll("table")].find((t) => t.querySelector("caption")?.textContent === "Size of the economy and growth, by year")!;
    const rows = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows.find((r) => r[0] === "2020")![2]).toBe("−5.6%");
    expect(rows.find((r) => r[0] === "2025")![2]).toBe("6.3%");
    const years = rows.map((r) => Number(r[0]));
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });
  it("draws the 2020 growth bar below the zero line and the others above it", () => {
    const svg = section(doc, "size-heading").querySelector(".signed svg")!;
    const zero = Number(svg.querySelector("line.zero")!.getAttribute("y1"));
    const rects = [...svg.querySelectorAll("rect")];
    const growth = series(data, province, "gdp_growth_pct").filter((p) => p.value !== null);
    expect(rects).toHaveLength(growth.length);
    growth.forEach((p, i) => {
      const y = Number(rects[i].getAttribute("y"));
      const h = Number(rects[i].getAttribute("height"));
      expect(h, String(p.year)).toBeGreaterThan(0);
      if (p.value! < 0) {
        expect(y, String(p.year)).toBeCloseTo(zero, 1); // top edge on the line, so the bar hangs below it
        expect(rects[i].classList.contains("neg")).toBe(true);
      } else {
        expect(y + h, String(p.year)).toBeCloseTo(zero, 1); // bottom edge on the line, so the bar stands above it
        expect(rects[i].classList.contains("neg")).toBe(false);
      }
    });
    expect(growth.find((p) => p.year === 2020)!.value).toBeLessThan(0);
    expect(rects.filter((r) => r.classList.contains("neg"))).toHaveLength(1);
    expect(squash(section(doc, "size-heading").textContent)).toContain("The bar for 2020 is below the line, because growth was −5.6%.");
  });

  it("lists the industries of the newest year, biggest first", () => {
    const s = section(doc, "industries-heading");
    const rows = [...s.querySelectorAll("table tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    const industries = data.indicators.filter((i) => i.id.startsWith(ECONOMY_INDUSTRY_PREFIX));
    expect(rows).toHaveLength(industries.length);
    const values = rows.map((r) => Number(r[1].replaceAll(",", "")));
    expect(values).toEqual([...values].sort((a, b) => b - a));
    expect(rows.map((r) => r[0]).sort()).toEqual(industries.map((i) => i.label).sort());
    expect(s.querySelectorAll("ol.bar-list li")).toHaveLength(industries.length);
    expect(squash(s.querySelector("ol.bar-list li")!.textContent)).toContain("Agriculture, Forestry, and Fishing");
  });
  it("shows the poverty years with the margin of error and the poverty line", () => {
    const rows = [...section(doc, "poverty-heading").querySelectorAll("table tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
    expect(rows).toEqual([
      ["2018", "12.6%", "10% to 15%", "23,580"],
      ["2021", "9.1%", "7% to 12%", "27,060"],
      ["2023", "10.2%", "8% to 13%", "29,189"],
    ]);
    expect(squash(section(doc, "poverty-heading").textContent)).toContain("The Philippine Statistics Authority (PSA) warns that some earlier poverty figures for Quirino are less precise.");
  });
  it("lists every harvest year, newest first", () => {
    const palay = series(data, province, "palay_production_t").map((p) => p.year);
    const table = [...section(doc, "farming-heading").querySelectorAll("table")].find((t) => t.querySelector("caption")!.textContent!.startsWith("Rice"))!;
    const years = [...table.querySelectorAll("tbody tr")].map((tr) => Number(tr.children[0].textContent));
    expect(years).toEqual([...palay].reverse());
  });
  it("shows the other crops, animals and fish from the data", () => {
    const s = squash(section(doc, "farming-heading").textContent);
    expect(s).toContain("Banana harvest49,084 metric tons");
    expect(s).toContain("Animals on 1 January 2026");
    expect(s).toContain("Crop figures are for 2025. Fish figures are for 2025. Animal counts are for 1 January 2026.");
    expect(s).toContain("Animal figures are counts on 1 January.");
    expect(s).toContain("Fish figures do not include the current year, because its data is not complete.");
    expect(s).toContain("Municipal fishing413 metric tons");
  });

  it("marks the scene.ph money figures as not checked by this site, and no PSA figure", () => {
    const s = section(doc, "government-heading");
    const cards = [...s.querySelectorAll(".fact")].map((c) => squash(c.textContent));
    expect(cards).toHaveLength(3);
    expect(cards[0]).toContain("Income of the provincial government2.2 billion pesosFiscal year 2025, not checked by this site");
    expect(cards[1]).toContain("Spending of the provincial government1.4 billion pesosFiscal year 2025, not checked by this site");
    expect(cards[2]).not.toContain("not checked");
    expect(text.match(/not checked by this site/g)).toHaveLength(2);
    for (const id of IDS.filter((i) => i !== "government-heading")) expect(squash(section(doc, id).textContent), id).not.toContain("not checked");
    // The mark of a money figure leads to scene.ph, the income class to PSA.
    const url = (card: Element) => doc.getElementById(card.querySelector("a")!.getAttribute("href")!.slice(1))!.querySelector("a")!.getAttribute("href");
    const all = [...s.querySelectorAll(".fact")];
    expect(url(all[0])).toBe("https://scene.ph/atlas/quirino");
    expect(url(all[2])).toContain("psa.gov.ph");
  });
  it("shows the income class as a number, with no pending block for the income class text", () => {
    const s = section(doc, "government-heading");
    expect(squash(s.textContent)).toContain("3rd income classas of the 4th quarter of 2023");
    expect(s.querySelectorAll(".pending")).toHaveLength(0);
    expect(squash(s.textContent)).not.toMatch(/\bFY\b/);
    expect(squash(s.textContent)).toContain("Fiscal year 2025");
    expect(latest(data, province, "income_class")!.value).toBe(3);
  });
  it("every source mark has a target and every source is marked, in order", () => {
    const targets = [...doc.querySelectorAll("ol.refs li")].map((li) => li.id);
    const marks = [...doc.querySelectorAll("a[aria-label^='Source ']")].map((a) => a.getAttribute("href")!.slice(1));
    expect(new Set(marks).size).toBeGreaterThan(0);
    for (const t of new Set(marks)) expect(targets, t).toContain(t);
    for (const t of targets) expect(marks, t).toContain(t);
    const firstSeen = [...new Set(marks.map((m) => Number(m.replace("ref-", ""))))];
    expect(firstSeen).toEqual([...firstSeen].sort((a, b) => a - b));
  });
});

// The STE checks below cover sentence length (25 words), a list of phrasal verbs, "FY" and the abbreviations only.
// They do not check passive voice or grammar, so a person must still read the text.
// ASD-STE100 on the built page: sentence length, phrasal verbs, and no "FY". Names, source titles and units stay as they are.
const blocks = (d: Document) => [...d.querySelectorAll("main p, main li, main caption, main th, main td, main h1, main h2, main h3")].map((e) => squash(e.textContent));
const sentences = (block: string) => block.split(/(?<=[.!?])\s+/).filter(Boolean);
describe("Economy tab text follows ASD-STE100 (checked on the built page)", () => {
  for (const root of ["dist", "dist-fixture", "dist-pending"]) {
    const doc = docOf(root, "data-bank/economy");
    it(`${root}: no sentence has more than 25 words`, () => {
      const long = blocks(doc).flatMap(sentences).filter((s) => s.split(" ").length > 25);
      expect(long).toEqual([]);
    });
    it(`${root}: no phrasal verb from the shared list, and no "FY"`, () => {
      const text = blocks(doc).join(" ");
      for (const p of PHRASAL) expect(text, p).not.toMatch(new RegExp(`\\b${p}\\b`, "i"));
      expect(text).not.toMatch(/\bFY\b/);
    });
  }
  it("catches a long sentence and a phrasal verb (self check)", () => {
    expect(sentences("One two. " + "word ".repeat(26).trim() + ".").filter((s) => s.split(" ").length > 25)).toHaveLength(1);
    expect(PHRASAL).toContain("leaves out");
  });
  it("explains PSA once before it is used, writes pesos and not PHP, and writes metric tons and not a bare t", () => {
    const text = blocks(docOf("dist", "data-bank/economy")).join(" ");
    const full = text.indexOf("Philippine Statistics Authority (PSA)");
    const bare = text.search(/\bPSA\b/);
    expect(full).toBeGreaterThanOrEqual(0);
    expect(bare, "the first PSA is the one in the full name").toBe(full + "Philippine Statistics Authority (".length);
    expect(text).not.toMatch(/\bPHP\b/);
    expect(text).not.toMatch(/\d t\b/);
    expect(text).not.toMatch(/\bt\)/);
    // Self check: the rules catch what they look for.
    expect("PSA says. The Philippine Statistics Authority (PSA) says.".search(/\bPSA\b/)).not.toBe("PSA says. The Philippine Statistics Authority (PSA) says.".indexOf("Philippine Statistics Authority (") + "Philippine Statistics Authority (".length);
    expect(/\d t\b/.test("49,084 t")).toBe(true);
  });
  it("uses one term for the size of the economy: no GDP or output on the page", () => {
    const text = blocks(docOf("dist", "data-bank/economy")).join(" ");
    expect(text).not.toMatch(/\bGDP\b|gross domestic product|\boutput\b/i);
  });
});

describe("Economy tab, builds without economy data", () => {
  for (const root of ["dist-pending", "dist-fixture"]) {
    it(`${root}: builds, and every block shows Data pending`, () => {
      const doc = docOf(root, "data-bank/economy");
      expect(doc.querySelector("h1")?.textContent).toBe("Economy");
      expect(doc.body.textContent).not.toMatch(/\bNaN\b|undefined/);
      for (const id of IDS) expect(section(doc, id).querySelectorAll(".pending").length, `${root} ${id}`).toBeGreaterThan(0);
      expect(section(doc, "sources-heading").querySelectorAll(".pending")).toHaveLength(1);
      expect(doc.querySelectorAll("[data-chart]")).toHaveLength(0);
      expect(doc.body.textContent).not.toContain("not checked by this site");
    });
  }
});

describe("old Economy address", () => {
  it("is a stub forwarding to /data-bank/economy/", () => {
    expect(existsSync("dist/data-bank/economic/index.html")).toBe(true);
    const d = docOf("dist", "data-bank/economic");
    expect(d.querySelector('meta[http-equiv="refresh"]')?.getAttribute("content")).toMatch(/url=\/data-bank\/economy\/$/);
  });
  it("the page files of Economy are gone", () => {
    expect(existsSync("src/pages/data-bank/economic.astro")).toBe(false);
    expect(existsSync("src/components/EconomySections.astro")).toBe(false);
  });
});

describe("links to the Economy tab", () => {
  it("the tab bar, the Data menu and the Data Bank card point to /data-bank/economy/", () => {
    expect(TABS.find((t) => t.id === "economy")?.href).toBe("/data-bank/economy/");
    const nav = buildNav(site.nav, data);
    const group = nav.find((n) => n.label === "Data" && "items" in n) as { items: { label: string; href: string }[] };
    expect(group.items.find((i) => i.label === "Economy")?.href).toBe("/data-bank/economy/");
    expect(docOf("dist", "data-bank").querySelector('main ul.entries a[href="/data-bank/economy/"]')?.textContent).toBe("Economy");
  });
});
