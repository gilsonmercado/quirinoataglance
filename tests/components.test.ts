import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import { formatYears, loadData } from "../src/lib/data";
import { sortRows } from "../src/scripts/sortable-table";
import KeyFigure from "../src/components/KeyFigure.astro";
import DataTable from "../src/components/DataTable.astro";
import ChartWithTable from "../src/components/ChartWithTable.astro";
import SourceNote from "../src/components/SourceNote.astro";
import PendingNotice from "../src/components/PendingNotice.astro";
import PhotoCredit from "../src/components/PhotoCredit.astro";
import TileBand from "../src/components/TileBand.astro";
import ReportForm from "../src/components/ReportForm.astro";
import TabBar from "../src/components/TabBar.astro";

const full = loadData("tests/fixtures/valid");
const empty = loadData("tests/fixtures/empty");
const one = loadData("tests/fixtures/oneyear");

async function render(component: any, props: Record<string, unknown>) {
  const c = await AstroContainer.create();
  return c.renderToString(component, { props });
}

function chartSpec(html: string) {
  const m = html.match(/data-chart="([^"]*)"/);
  expect(m).not.toBeNull();
  const json = m![1].replace(/&quot;/g, `"`).replace(/&amp;/g, "&");
  return JSON.parse(json) as { labels: string[]; datasets: { data: (number | null)[] }[] };
}

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("KeyFigure", () => {
  const props = { label: "Population", place: "testprov", indicator: "population" };
  it("shows value, year and source when data exists", async () => {
    const html = await render(KeyFigure, { ...props, data: full });
    expect(html).toContain("300");
    expect(html).toContain("2020");
    expect(html).toContain("Test Source");
  });
  it("shows Data pending and no NaN when empty", async () => {
    const html = await render(KeyFigure, { ...props, data: empty });
    expect(html).toContain("Data pending");
    expect(html).not.toMatch(/NaN|undefined|null/);
  });
});

describe("KeyFigure compact card", () => {
  const NONE = "No licence stated by PSA; attributed to PSA";
  const withShort = {
    ...full,
    indicators: full.indicators.map((i) => (i.id === "population" ? { ...i, unit: "persons" } : i)),
    sources: full.sources.map((s) => ({ ...s, short_name: "Short Src", licence: NONE })),
    observations: full.observations.map((o) => ({ ...o, licence: NONE })),
  };
  const props = { label: "People living in Quirino", place: "testprov", indicator: "population", data: withShort };
  it("shows the short source, year and a link to the Sources page anchor, not the full name", async () => {
    const html = await render(KeyFigure, props);
    expect(html).toContain("Short Src");
    expect(html).not.toContain("Test Source");
    expect(html).toMatch(/<a[^>]+href="\/sources\/?#src1"/);
    expect(html).toContain("2020");
  });
  it("keeps the licence, in short form", async () => {
    const html = await render(KeyFigure, props);
    expect(html).toContain("Licence: none stated by PSA");
    expect(html).not.toContain("attributed to PSA");
  });
  it("falls back to the full name when there is no short name", async () => {
    const html = await render(KeyFigure, { ...props, data: { ...withShort, sources: full.sources } });
    expect(html).toContain("Test Source");
  });
  it("puts the unit in a small unit element, outside the big number, unless the label says it", async () => {
    const html = await render(KeyFigure, { ...props, label: "Count" });
    expect(html).toMatch(/<span class="unit\b[^"]*"[^>]*>persons<\/span>/);
    expect(html).toMatch(/<p class="value\b[^"]*"[^>]*>300 <span/);
    for (const label of ["Total persons counted", "People living in Quirino"]) {
      expect(await render(KeyFigure, { ...props, label }), label).not.toMatch(/class="unit\b/);
    }
  });
  it("uses the singular unit when the value is 1, and the plural otherwise", async () => {
    const one = (unit: string, value: number) => ({
      ...withShort,
      indicators: withShort.indicators.map((i) => (i.id === "population" ? { ...i, unit } : i)),
      observations: withShort.observations.map((o) => (o.indicator === "population" ? { ...o, value } : o)),
    });
    expect(await render(KeyFigure, { ...props, label: "Parks", data: one("places", 1) })).toMatch(/>place<\/span>/);
    expect(await render(KeyFigure, { ...props, label: "Parks", data: one("places", 5) })).toMatch(/>places<\/span>/);
    expect(await render(KeyFigure, { ...props, label: "Count", data: one("persons", 1) })).toMatch(/>person<\/span>/);
    expect(await render(KeyFigure, { ...props, label: "Count", data: one("persons", 300) })).toMatch(/>persons<\/span>/);
  });
  it("keeps the percent sign with the number and adds no unit element", async () => {
    const html = await render(KeyFigure, { label: "Rate", place: "testprov", indicator: "rate", data: withShort });
    expect(html).not.toMatch(/class="unit\b/);
  });
  it("chart and data bank source notes keep the full name", async () => {
    const html = await render(SourceNote, { source: "src1", year: 2020, data: withShort });
    expect(html).toContain("Test Source");
  });
});

describe("DataTable", () => {
  const columns = [
    { key: "year", label: "Year" },
    { key: "v", label: "Value", numeric: true },
  ];
  it("renders caption, th scope and sort buttons when sortable", async () => {
    const html = await render(DataTable, { caption: "My caption", columns, rows: [{ year: 2020, v: 1 }], sortable: true });
    expect(html).toContain("<caption");
    expect(html).toContain("My caption");
    expect(html).toContain('scope="col"');
    expect(html).toContain("<button");
  });
  it("renders null as Data pending", async () => {
    const html = await render(DataTable, { caption: "c", columns, rows: [{ year: 2020, v: null }] });
    expect(html).toContain("Data pending");
    expect(html).not.toContain("<button");
  });
});

describe("ChartWithTable", () => {
  it("renders one row for one year", async () => {
    const html = await render(ChartWithTable, { title: "T", kind: "line", place: "testprov", indicators: ["population"], data: one });
    expect(count(html, /<tbody[\s\S]*?<\/tbody>/g)).toBe(1);
    expect(count(html.match(/<tbody[\s\S]*?<\/tbody>/)![0], /<tr/g)).toBe(1);
    expect(html).toContain("1,234");
    const spec = chartSpec(html);
    expect(spec.labels).toEqual(["2020"]);
    expect(spec.datasets[0].data).toEqual([1234]);
  });
  it("plainNumbers drops the unit from the cells and puts it in the column heading; off by default", async () => {
    const unit = "persons";
    const withUnit = { ...one, indicators: one.indicators.map((i) => (i.id === "population" ? { ...i, unit } : i)) };
    const props = { title: "T", kind: "line", place: "testprov", indicators: ["population"], data: withUnit };
    const plain = await render(ChartWithTable, { ...props, plainNumbers: true });
    expect(plain.match(/<tbody[\s\S]*?<\/tbody>/)![0]).not.toContain(unit);
    expect(plain.match(/<thead[\s\S]*?<\/thead>/)![0]).toContain(`(${unit})`);
    const normal = await render(ChartWithTable, props);
    expect(normal.match(/<tbody[\s\S]*?<\/tbody>/)![0]).toContain(unit);
  });
  it("shows pending in the table and keeps the pending year on the chart axis as a gap", async () => {
    const html = await render(ChartWithTable, { title: "T", kind: "bar", place: "testprov", indicators: ["population"], data: full });
    expect(html).toContain("Data pending");
    expect(count(html.match(/<tbody[\s\S]*?<\/tbody>/)![0], /<tr/g)).toBe(4);
    const spec = chartSpec(html);
    expect(spec.labels).toEqual(["2010", "2015", "2020", "2024"]);
    expect(spec.datasets[0].data).toEqual([100, 200, 300, null]);
    for (const v of spec.datasets[0].data) expect(v === null || (Number.isFinite(v) && v !== 0)).toBe(true);
  });
  it("renders table and a pending notice, no NaN, with empty data", async () => {
    const html = await render(ChartWithTable, { title: "T", kind: "line", place: "testprov", indicators: ["population"], data: empty });
    expect(html).toContain("Data pending");
    expect(html).not.toMatch(/NaN|undefined/);
  });
});

describe("formatYears", () => {
  it("shows three or more years in a row as a range", () => {
    expect(formatYears([1987, 1988, 1989, 1990])).toBe("1987–1990");
    expect(formatYears([2019, 2020, 2021, 2022, 2023, 2024, 2025])).toBe("2019–2025");
  });
  it("keeps gaps and runs of two as separate items", () => {
    expect(formatYears([2018, 2021, 2023])).toBe("2018, 2021, 2023");
    expect(formatYears([2015, 2020, 2021])).toBe("2015, 2020, 2021");
    expect(formatYears([2000, 2007, 2008, 2009, 2015, 2020, 2021, 2022])).toBe("2000, 2007–2009, 2015, 2020–2022");
    expect(formatYears([2024])).toBe("2024");
  });
});

describe("source line of a series", () => {
  const line = async (years: number[], name = "Test Source. We leave out the year still under way") => {
    const data = { ...full, sources: full.sources.map((s) => ({ ...s, name })) };
    const html = await render(SourceNote, { source: "src1", years, licence: "CC BY 4.0", data });
    return new JSDOM(html).window.document.querySelector("p")!.textContent!.replace(/\s+/g, " ").trim();
  };
  it("puts the years in their own sentence, after the source name", async () => {
    expect(await line([1987, 1988, 1989])).toBe("Source: Test Source. We leave out the year still under way. Years: 1987–1989. Licence: CC BY 4.0");
    expect(await line([2025])).toBe("Source: Test Source. We leave out the year still under way. Year: 2025. Licence: CC BY 4.0");
  });
  it("does not double the full stop of a name that ends with one", async () => {
    expect(await line([2018, 2021], "Cagayan Valley.")).toBe("Source: Cagayan Valley. Years: 2018, 2021. Licence: CC BY 4.0");
  });
  it("is what a chart shows", async () => {
    const html = await render(ChartWithTable, { title: "T", kind: "line", place: "testprov", indicators: ["population"], data: one });
    expect(new JSDOM(html).window.document.querySelector(".source-note")!.textContent!.replace(/\s+/g, " ")).toContain(". Year: 2020.");
  });
});

describe("SourceNote and PendingNotice", () => {
  it("renders source name and year", async () => {
    const html = await render(SourceNote, { source: "src1", year: 2020, data: full });
    expect(html).toContain("Test Source");
    expect(html).toContain("2020");
  });
  it("compact: keeps a space between the year and the licence, so search text does not join them", async () => {
    const html = await render(SourceNote, { source: "src1", year: 2020, licence: "CC BY 4.0", data: full, compact: true });
    expect(new JSDOM(html).window.document.querySelector("p")!.textContent).toMatch(/2020\s+Licence:/);
  });
  it("renders nothing for unknown source", async () => {
    const html = await render(SourceNote, { source: "nope", year: 2020, data: full });
    expect(html.trim()).toBe("");
  });
  it("PendingNotice says Data pending", async () => {
    expect(await render(PendingNotice, {})).toContain("Data pending");
  });
});

describe("no downloads", () => {
  it("no component outputs a download attribute", async () => {
    const htmls = [
      await render(KeyFigure, { label: "x", place: "testprov", indicator: "population", data: full }),
      await render(DataTable, { caption: "c", columns: [{ key: "a", label: "A" }], rows: [{ a: 1 }], sortable: true }),
      await render(ChartWithTable, { title: "T", kind: "line", place: "testprov", indicators: ["population"], data: full }),
      await render(SourceNote, { source: "src1", year: 2020, data: full }),
    ];
    for (const h of htmls) expect(h).not.toMatch(/\sdownload[\s=>]/i);
  });
});

describe("sortRows", () => {
  const P = "Data pending";
  it("sorts numeric ignoring thousands separators, pending last both ways", () => {
    const cells = ["1,200", P, "300", "25"];
    expect(sortRows(cells, true, "asc")).toEqual([3, 2, 0, 1]);
    expect(sortRows(cells, true, "desc")).toEqual([0, 2, 3, 1]);
  });
  it("sorts text case-insensitively", () => {
    expect(sortRows(["b", "A", P], false, "asc")).toEqual([1, 0, 2]);
  });
  it("is stable for equal values", () => {
    expect(sortRows(["1", "1", "1"], true, "asc")).toEqual([0, 1, 2]);
  });
  it("strips unit suffixes like % for numeric", () => {
    expect(sortRows(["10.5%", "2.0%"], true, "asc")).toEqual([1, 0]);
  });
});

describe("PhotoCredit", () => {
  const image = {
    id: "hero", file: "hero.jpg", title: "Rice", author: "A", licence: "CC BY 4.0",
    licence_url: "https://creativecommons.org/licenses/by/4.0/", source_url: "https://commons.wikimedia.org/wiki/File:Hero.jpg", alt: "",
  };
  it("names Wikimedia Commons for a Commons source", async () => {
    const html = await render(PhotoCredit, { image });
    expect(html).toMatch(/<a href="https:\/\/commons\.wikimedia\.org\/wiki\/File:Hero\.jpg">Wikimedia Commons<\/a>/);
  });
  it("names the host for any other source", async () => {
    const html = await render(PhotoCredit, { image: { ...image, source_url: "https://example.org/p/1" } });
    expect(html).toMatch(/>example\.org<\/a>/);
    expect(html).not.toContain(">source<");
  });
});

describe("TileBand", () => {
  const tiles = [
    { title: "People", href: "/data-bank/people", tone: "people", figures: [{ indicator: "population", place: "testprov", noun: "people" }] },
    { title: "Economy", href: "/data-bank/economic", tone: "economy" },
  ];
  it("renders each tile as exactly one link (no nested links), with figure, source and year, or title and arrow", async () => {
    const html = await render(TileBand, { tiles, data: full });
    expect(count(html, /<a[\s>]/g)).toBe(2);
    expect(html).toContain('data-tone="people"');
    expect(html).toMatch(/300/);
    expect(html).toContain("people");
    expect(html).toContain("Test Source");
    expect(html).toContain("2020");
    const econ = html.slice(html.indexOf('data-tone="economy"'));
    expect(econ).not.toContain("tile-figure");
    expect(econ).toContain("Economy");
  });
  it("shows the pending notice when the figure has no data", async () => {
    const html = await render(TileBand, { tiles, data: empty });
    expect(html).toContain("Data pending");
    expect(html).not.toMatch(/NaN|undefined/);
  });
  it("never puts a paragraph inside a span (source note and pending notice are <p>)", async () => {
    for (const data of [full, empty]) {
      // The HTML parser keeps a <p> inside a <span> as written, so the DOM shows the bad nesting.
      const doc = new JSDOM(await render(TileBand, { tiles, data })).window.document;
      expect(doc.querySelector(".tile-figure p")).not.toBeNull();
      expect(doc.querySelector("span p")).toBeNull();
    }
  });
  it("joins several figures with a middle dot", async () => {
    const two = [{ title: "Towns", href: "/towns", tone: "towns", figures: [
      { indicator: "population", place: "testprov", noun: "towns" },
      { indicator: "population", place: "testprov", noun: "barangays" },
    ] }];
    const html = await render(TileBand, { tiles: two, data: full });
    expect(html).toMatch(/300 towns · 300 barangays/);
  });
});

describe("ReportForm", () => {
  const props = { formKey: "test-key-123", thanksUrl: "https://quirinoataglance.vercel.app/contact/thanks/" };
  const form = async () =>
    new JSDOM(await render(ReportForm, props)).window.document.querySelector("form") as HTMLFormElement;

  it("posts to Web3Forms with the key, subject, sender name and the thank-you page", async () => {
    const f = await form();
    expect(f.getAttribute("action")).toBe("https://api.web3forms.com/submit");
    expect(f.getAttribute("method")?.toLowerCase()).toBe("post");
    const hidden = (n: string) => f.querySelector(`input[type="hidden"][name="${n}"]`)?.getAttribute("value");
    expect(hidden("access_key")).toBe("test-key-123");
    expect(hidden("subject")).toBe("Quirino at a Glance: mistake report");
    expect(hidden("from_name")).toBe("Quirino at a Glance");
    expect(hidden("redirect")).toBe(props.thanksUrl);
  });

  it("has three labelled fields: a required message, an optional page and an optional email", async () => {
    const f = await form();
    const what = f.querySelector('textarea[name="message"]') as HTMLTextAreaElement;
    const where = f.querySelector('input[name="page"]') as HTMLInputElement;
    const email = f.querySelector('input[name="email"]') as HTMLInputElement;
    for (const el of [what, where, email]) {
      expect(el).not.toBeNull();
      expect(f.querySelector(`label[for="${el.id}"]`)).not.toBeNull();
    }
    expect(what.required).toBe(true);
    expect(where.required).toBe(false);
    expect(email.required).toBe(false);
    expect(email.type).toBe("email");
    expect(f.querySelector('button[type="submit"]')?.textContent).toBe("Send report");
  });

  it("hides the robot trap from people and keyboards, and shows no email address", async () => {
    const f = await form();
    const trap = f.querySelector('input[name="botcheck"]') as HTMLInputElement;
    expect(trap.hidden).toBe(true);
    expect(trap.getAttribute("tabindex")).toBe("-1");
    expect(f.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(f.outerHTML).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});

describe("TabBar", () => {
  const doc = async (current: string) => new JSDOM(await render(TabBar, { current })).window.document;
  it("lists the tabs in order with their addresses", async () => {
    const links = [...(await doc("overview")).querySelectorAll("nav.tab-bar li a")];
    expect(links.map((a) => a.textContent?.trim())).toEqual(["Overview", "People", "Places", "Land", "Economy", "Government", "History", "Sources"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/data-bank/",
      "/data-bank/people/",
      "/data-bank/places/",
      "/data-bank/environmental/",
      "/data-bank/economic/",
      "/government/",
      "/history/",
      "/sources/",
    ]);
  });
  it("marks only the current tab", async () => {
    const current = (await doc("people")).querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].textContent?.trim()).toBe("People");
  });
  it("is a labelled nav", async () => {
    expect((await doc("land")).querySelector('nav[aria-label="Data Bank sections"]')).not.toBeNull();
  });
});
