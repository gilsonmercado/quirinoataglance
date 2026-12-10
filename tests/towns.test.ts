import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { site } from "../src/config/site";

const SLUGS = ["aglipay", "cabarroguis", "diffun", "maddela", "nagtipunan", "saguday"];
const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const names = Object.fromEntries(
  loadData()
    .places.filter((p) => p.type === "municipality")
    .map((p) => [p.id, p.name]),
);

for (const [label, root] of [
  ["real data (dist)", "dist"],
  ["fixture data (dist-towns)", "dist-towns"],
] as const) {
  describe(`town pages, ${label}`, () => {
    it("builds exactly six town pages", () => {
      const built = readdirSync(`${root}/towns`, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(`${root}/towns/${d.name}/index.html`))
        .map((d) => d.name)
        .sort();
      expect(built).toEqual(SLUGS);
    });

    it("each page has one h1 equal to the town name, ordered headings, site title", () => {
      for (const s of SLUGS) {
        const doc = page(root, `towns/${s}`);
        expect(doc.querySelectorAll("h1"), s).toHaveLength(1);
        expect(doc.querySelector("h1")?.textContent).toBe(names[s]);
        expect(doc.querySelector("title")?.textContent).toContain(site.name);
        const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
        levels.forEach((l, i) => {
          if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
        });
        expect(doc.querySelectorAll("main section[aria-labelledby]").length).toBeGreaterThanOrEqual(4);
      }
    });

    it("index has one h1, six town links and a sortable table of six linked rows", () => {
      const doc = page(root, "towns");
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      const table = doc.querySelector("table[data-sortable]")!;
      expect(table).not.toBeNull();
      expect(table.querySelectorAll("tbody tr")).toHaveLength(6);
      const links = [...table.querySelectorAll("tbody th a")].map((a) => a.getAttribute("href"));
      expect(links).toEqual(SLUGS.map((s) => `/towns/${s}`));
      expect(doc.querySelectorAll('main ul a[href^="/towns/"]')).toHaveLength(6);
      expect([...table.querySelectorAll("thead th")].map((t) => t.textContent!.trim())).toHaveLength(5);
    });

    it("has no download attribute", () => {
      for (const p of ["towns", ...SLUGS.map((s) => `towns/${s}`)]) {
        expect(page(root, p).querySelectorAll("[download]"), p).toHaveLength(0);
      }
    });
  });
}

describe("town pages, real build", () => {
  it("every key figure is either a value with source and year or pending", () => {
    for (const slug of SLUGS) {
      const doc = page("dist", `towns/${slug}`);
      const figs = [...doc.querySelectorAll(".key-figure")];
      expect(figs.length, slug).toBeGreaterThan(0);
      for (const f of figs) {
        const ok = f.querySelector(".pending") !== null || f.querySelector(".source-note") !== null;
        expect(ok, slug).toBe(true);
      }
    }
  });

  it("every index value cell is a value with a year or Data pending", () => {
    const doc = page("dist", "towns");
    for (const td of doc.querySelectorAll("tbody td")) {
      expect(td.textContent!.trim()).toMatch(/^(Data pending|.+ \(\d{4}\))$/);
    }
  });
});

describe("town pages, fixture build: per-year sources", () => {
  const section = (doc: Document, heading: string) =>
    [...doc.querySelectorAll("main section")].find((s) => s.querySelector("h2")?.textContent!.startsWith(heading))!;

  it("shows the source of EACH year in the census history, not only the latest", () => {
    const doc = page("dist-towns", "towns/aglipay");
    const notes = [...section(doc, "Census history").querySelectorAll(".source-note")].map((n) => n.textContent!);
    const other = notes.find((t) => t.includes("Other Source"))!;
    expect(other).toContain("2010");
    expect(other).toContain("Other licence");
    expect(other).not.toContain("2020");
    const test = notes.find((t) => t.includes("Test Source"))!;
    expect(test).toContain("2015");
    expect(test).toContain("2020");
    expect(test).toContain("Test licence");
    expect(test).not.toContain("2010");
    expect(notes.join(" ")).not.toContain("2024");
    expect(section(doc, "Census history").querySelector('a[href="https://example.org/other"]')).not.toBeNull();
  });

  it("shows the source under the share-of-province table", () => {
    const doc = page("dist-towns", "towns/aglipay");
    const note = section(doc, "Share of").querySelector(".source-note")!;
    expect(note.textContent).toContain("Test Source");
    expect(note.textContent).toContain("2020");
  });

  it("keeps a pending year in the table and on the chart axis as a gap", () => {
    const doc = page("dist-towns", "towns/aglipay");
    const hist = section(doc, "Census history");
    expect(hist.querySelector("table")!.textContent).toContain("2024");
    expect(hist.querySelector("table")!.textContent).toContain("Data pending");
    const spec = JSON.parse(hist.querySelector("[data-chart]")!.getAttribute("data-chart")!);
    expect(spec.labels).toEqual(["2010", "2015", "2020", "2024"]);
    expect(spec.datasets[0].data).toEqual([1000, 1100, 1200, null]);
  });

  it("chart script does not join over missing years", () => {
    const src = readFileSync("src/scripts/chart.ts", "utf8");
    expect(src).toContain("spanGaps: false");
    expect(src).not.toContain("spanGaps: true");
  });
});

describe("town pages, fixture build", () => {
  it("renders values with source and year", () => {
    const doc = page("dist-towns", "towns/aglipay");
    const text = doc.body.textContent!;
    expect(text).toContain("1,200 persons");
    expect(text).toContain("250.50 km²");
    expect(text).toContain("12.50%");
    expect(text).toContain("1.80%");
    expect(doc.querySelector("table caption")?.textContent).toBe("Population");
    expect(doc.querySelectorAll(".chart").length).toBeGreaterThanOrEqual(1);
    const note = doc.querySelector(".source-note")!;
    expect(note.textContent).toContain("Test Source");
    expect(note.textContent).toContain("2020");
    // The card links to its entry on the Sources page; the chart and table notes keep the full citation link.
    expect(note.querySelector('a[href="/sources#src1"]')).not.toBeNull();
    expect(doc.querySelector('.source-note:not(.compact) a[href="https://example.org/source"]')).not.toBeNull();
  });

  it("a town with no rows still builds and shows pending", () => {
    const doc = page("dist-towns", "towns/saguday");
    expect(doc.querySelector("h1")?.textContent).toBe("Saguday");
    expect(doc.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(4);
    expect(doc.querySelectorAll("main table")).toHaveLength(0);
    expect(doc.body.textContent).not.toMatch(/\bNaN\b/);
  });

  it("index table shows values, pending cells and sources", () => {
    const doc = page("dist-towns", "towns");
    const rows = [...doc.querySelectorAll("table tbody tr")];
    const aglipay = rows[0].textContent!;
    expect(aglipay).toContain("1,200 persons (2020)");
    expect(aglipay).toContain("250.50 km² (2020)");
    expect(rows[5].textContent).toContain("Data pending");
  });

  it("ties each value to its own year and source when towns differ", () => {
    const doc = page("dist-towns", "towns");
    const rows = [...doc.querySelectorAll("table tbody tr")];
    expect(rows[0].textContent).toContain("(2020)");
    expect(rows[3].textContent).toContain("3,400 persons (2015)");
    expect(rows[3].textContent).not.toContain("2020");
    const notes = [...doc.querySelectorAll(".notes li")];
    const forTown = (name: string) => notes.filter((li) => li.textContent!.includes(name));
    const aglipay = forTown("Aglipay, Population")[0];
    expect(aglipay.textContent).toContain("Test Source");
    expect(aglipay.textContent).toContain("2020");
    const maddela = forTown("Maddela, Population")[0];
    expect(maddela.textContent).toContain("Other Source");
    expect(maddela.textContent).toContain("2015");
    expect(maddela.textContent).not.toContain("Test Source");
    expect(maddela.textContent).toContain("Licence: Other licence");
    expect(forTown("Saguday")).toHaveLength(0);
  });

  it("numeric sort still ranks values with a year and keeps pending last", async () => {
    const { sortRows } = await import("../src/scripts/sortable-table");
    expect(sortRows(["1,200 persons (2020)", "Data pending", "3,400 persons (2015)"], true, "desc")).toEqual([2, 0, 1]);
    expect(sortRows(["1,200 persons (2020)", "Data pending", "3,400 persons (2015)"], true, "asc")).toEqual([0, 2, 1]);
  });
});

describe("town page copy", () => {
  it("has no digits in the sentences written in the page source", () => {
    for (const f of ["src/pages/towns/index.astro", "src/pages/towns/[town].astro"]) {
      const src = readFileSync(f, "utf8");
      const markup = src.replace(/^---[\s\S]*?---/, "").replace(/<style[\s\S]*?<\/style>/g, "");
      const frontmatter = src.match(/^---([\s\S]*?)---/)?.[1] ?? "";
      const strings = [...frontmatter.matchAll(/"([^"]*)"|`([^`]*)`/g)]
        .map((m) => m[1] ?? m[2])
        .filter((s) => !s.startsWith(".") && !s.startsWith("/") && !/^[a-z0-9_]+$/.test(s));
      const text = markup.replace(/<[^>]+>/g, " ").replace(/\{[^}]*\}/g, " ");
      for (const chunk of [text, ...strings]) {
        // heading tags such as h1 are markup, not copy; strip tag names before checking
        expect(chunk, f).not.toMatch(/\d/);
      }
    }
  });
});

describe("town pages CSS", () => {
  it("uses token variables only", () => {
    for (const f of ["src/pages/towns/index.astro", "src/pages/towns/[town].astro"]) {
      const css = readFileSync(f, "utf8").match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b\d+px\b/);
      expect(css, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});

describe("section headings are unchanged by the page banner", () => {
  const headings = (path: string) => [...page("dist", path).querySelectorAll("main h2")].map((h) => h.textContent);
  it("Towns and every town", () => {
    expect(headings("towns")).toEqual(["Municipalities", "Compare the municipalities"]);
    expect(page("dist", "towns").querySelector(".page-banner h1")?.textContent).toBe("Towns");
    for (const s of SLUGS) {
      expect(headings(`towns/${s}`), s).toEqual(["Key figures", "Census history", "Share of Quirino", "Land and density"]);
      expect(page("dist", `towns/${s}`).querySelector(".page-banner h1")?.textContent).toBe(names[s]);
    }
  });
});
