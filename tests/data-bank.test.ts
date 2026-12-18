import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { site } from "../src/config/site";
import { formatValue, latest, loadData, provinceOf, series } from "../src/lib/data";
import VitalSections from "../src/components/VitalSections.astro";

// The category pages. People (social) and registered voters (other) are on the People tab, /data-bank/people/
// (tests/people-tab.test.ts); their old addresses forward there.
const CATEGORIES = ["institutional"];
const PAGES = [...CATEGORIES, "people", "places", "land", "economy"];
const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;

for (const [name, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-fixture)", "dist-fixture"],
] as const) {
  describe(`data bank, ${name}`, () => {
    it("index has one h1 and five category links with counts, People linking to its tab", () => {
      const doc = page(root, "data-bank");
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelector("h1")?.textContent).toBe("Data Bank");
      for (const href of [...CATEGORIES.map((c) => `/data-bank/${c}`), "/data-bank/people/", "/data-bank/places/", "/data-bank/land/"]) {
        const a = doc.querySelector(`main ul.entries a[href="${href}"]`);
        expect(a, href).not.toBeNull();
        expect(a!.closest("li")!.textContent).toMatch(/\d+ indicators?/);
      }
      expect(doc.querySelectorAll("main ul.entries a")).toHaveLength(5);
    });

    it("builds the category pages and the People tab, each with one h1 and ordered headings", () => {
      for (const c of PAGES) {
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
      for (const p of ["data-bank", ...PAGES.map((c) => `data-bank/${c}`)]) {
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

describe("data bank, fixture build", () => {
  // The People figures of the fixture (values, the source and licence of each year, a text indicator with a stray
  // number) are checked on the People tab in tests/people-tab.test.ts.

  it("treats a category of text-only or empty indicators as one pending notice", () => {
    for (const c of ["institutional"]) {
      const doc = page("dist-fixture", `data-bank/${c}`);
      expect(doc.querySelectorAll(".pending"), c).toHaveLength(1);
      expect(doc.body.textContent).not.toMatch(/\bNaN\b/);
    }
  });

  it("index counts indicators from the data", () => {
    const doc = page("dist-fixture", "data-bank");
    const li = doc.querySelector('main ul.entries a[href="/data-bank/people/"]')!.closest("li")!;
    // the fixture has 4 social indicators and no other; age_under15_pct is on hold (config/shown.ts) and not counted
    expect(li.textContent).toContain("3 indicators");
    expect(doc.querySelector('main a[href="/data-bank/other"]')).toBeNull();
  });
});

describe("page CSS", () => {
  it("uses token variables only (no literal minmax widths, px borders or hex colours)", () => {
    for (const f of [
      "src/pages/index.astro",
      "src/pages/data-bank/index.astro",
      "src/pages/data-bank/[category].astro",
      "src/pages/data-bank/economy.astro",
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
    for (const c of CATEGORIES) check(`data-bank/${c}`, ["Indicators"]);
  });
});


describe("People tab, births and deaths (real data)", () => {
  const data = loadData("data");
  const place = provinceOf(data).id;
  const doc = page("dist", "data-bank/people");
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
  // The entry of "Sources for this page" that a block's first source mark points to.
  const refOf = (el: Element) => doc.getElementById(el.querySelector(".ref a")!.getAttribute("href")!.slice(1))!.textContent;

  it("comes after the other figures about people, just before the sources", () => {
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent).slice(-3)).toEqual(["More figures", "Births and deaths", "Sources for this page"]);
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
  });

  it("lists the births and deaths indicators once, not again with the other figures", () => {
    const more = section("More figures");
    for (const label of ["Registered births", "Registered deaths", "Registered infant deaths", "Registered maternal deaths"]) {
      expect(squash(more.textContent), label).not.toContain(label);
    }
    expect(squash(more.textContent)).toContain("Population density");
  });

  it("has four key figures equal to the latest observations, with source and year", () => {
    const figures = [...vital.querySelectorAll(".key-figure")];
    expect(figures.map((f) => f.querySelector(".label")!.textContent)).toEqual(["Births", "Deaths", "Infant deaths", "Maternal deaths"]);
    ["births_registered", "deaths_registered", "infant_deaths_registered", "maternal_deaths_registered"].forEach((id, i) => {
      const point = latest(data, place, id)!;
      // KeyFigure says "1 person" (tests/people-tab.test.ts); every other value reads as formatValue gives it.
      expect(squash(figures[i].querySelector(".value")!.textContent)).toBe(formatValue(point.value, id, data).replace(/^1 persons$/, "1 person"));
      // On the People tab the source is a numbered mark after the year, pointing into "Sources for this page".
      expect(squash(figures[i].querySelector(".year")!.textContent)).toMatch(new RegExp(`^${point.year} \\[\\d+\\]$`));
      expect(figures[i].querySelector(".source-note")).toBeNull();
      expect(squash(refOf(figures[i]))).toContain(data.sources.find((s) => s.id === point.source)!.name.replace(/\.$/, ""));
      expect(squash(refOf(figures[i]))).toContain("Licence: none stated by PSA");
    });
  });

  it("says that late registration can raise the latest year", () => {
    expect([...vital.querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
      "These are births and deaths registered with the Philippine Statistics Authority (PSA). Families register some births and deaths late, so the figure for the latest year can still rise.",
    );
  });

  it("charts births and deaths for every year from 2013 to the latest, with no gap", () => {
    const last = latest(data, place, "births_registered")!.year;
    const rows = rowsOf("Births and deaths each year");
    // The table lists the newest year first so the latest years are not hidden in the scrolling box.
    expect(rows.map((r) => r[0])).toEqual(Array.from({ length: last - 2013 + 1 }, (_, i) => String(last - i)));
    // The chart is drawn at build time (no chart library): two lines, the first and last year labelled, one point a year.
    expect(vital.querySelector("[data-chart]")).toBeNull();
    const paths = [...vital.querySelectorAll(".vital-years svg path")];
    expect(paths).toHaveLength(2);
    for (const p of paths) expect(p.getAttribute("d")!.match(/[ML]/g)).toHaveLength(last - 2013 + 1);
    const labels = [...vital.querySelectorAll(".vital-years .xl span")].map((x) => x.textContent);
    expect(labels[0]).toBe("2013");
    expect(labels.at(-1)).toBe(String(last));
    const births = series(data, place, "births_registered").find((p) => p.year === 2013)!;
    expect(rows[rows.length - 1][1]).toBe(births.value!.toLocaleString("en-US"));
    expect(rows.flat().join(" ")).not.toContain("persons");
    expect(vital.querySelector("table")!.textContent).toContain("Registered births (persons)");
  });

  it("says the table lists the newest year first and scrolls back to 2013", () => {
    expect([...vital.querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
      "The table lists the newest year first. To see earlier years back to 2013, scroll in the table.",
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

  it("credits the births and the deaths source of the yearly and the town table in the numbered list", () => {
    expect(vital.querySelectorAll(".source-note")).toHaveLength(0);
    const year = latest(data, towns[0].id, "births_registered")!.year;
    for (const block of vital.querySelectorAll(".vital-src")) {
      const entries = [...block.querySelectorAll(".ref a")].map((a) => squash(doc.getElementById(a.getAttribute("href")!.slice(1))!.textContent));
      expect(entries.some((n) => n.includes("registered births") && n.includes("Licence: none stated by PSA"))).toBe(true);
      expect(entries.some((n) => n.includes("registered deaths") && n.includes("Licence: none stated by PSA"))).toBe(true);
      // The years read as their own sentence, never as the end of the source name.
      for (const n of entries) expect(n).toMatch(new RegExp(`Years?: [^.]*${year}\\.`));
    }
    expect(vital.querySelectorAll(".vital-src")).toHaveLength(2);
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
