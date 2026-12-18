import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";
import { formatValue, latest, loadData, provinceOf } from "../src/lib/data";

const doc = new JSDOM(readFileSync("dist/index.html", "utf8")).window.document;

describe("homepage (built dist/index.html)", () => {
  it("has exactly one h1 and ordered heading levels", () => {
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    const levels = [...doc.querySelectorAll("h1,h2,h3,h4")].map((h) => Number(h.tagName[1]));
    levels.forEach((l, i) => {
      if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });

  it("has header, nav, main and footer landmarks", () => {
    for (const s of ["header", "nav", "main", "footer"]) {
      expect(doc.querySelector(s), s).not.toBeNull();
    }
  });

  it("shows five key figures, each with a value and source note or the pending notice", () => {
    const figs = [...doc.querySelectorAll(".overview .stats li")];
    expect(figs).toHaveLength(5);
    for (const f of figs) {
      const pending = f.querySelector(".pending");
      if (pending) {
        expect(pending.textContent?.trim()).toBe("Data pending");
      } else {
        expect(f.querySelector(".value")?.textContent?.trim()).toBeTruthy();
        expect(f.querySelector(".source-note")).not.toBeNull();
      }
    }
  });

  it("has a labelled search form that GETs /search", () => {
    const form = doc.querySelector("main form") as HTMLFormElement;
    expect(form).not.toBeNull();
    expect(form.getAttribute("action")).toBe("/search");
    expect(form.getAttribute("method")?.toLowerCase()).toBe("get");
    const input = form.querySelector('input[type="search"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(form.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    expect(form.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it("links to Data Bank, Atlas and Towns", () => {
    for (const href of ["/data-bank", "/atlas", "/towns"]) {
      expect(doc.querySelector(`main a[href="${href}"]`), href).not.toBeNull();
    }
  });

  it("uses site config text and has no download links", () => {
    expect(doc.querySelector("h1")?.textContent).toBe(site.name);
    expect(doc.querySelector(".home-head")?.textContent).toContain("Open data, maps and facts on Quirino province, in plain words.");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
  });

  it("has a neutral first h2 (Key figures); tiles are not headings", () => {
    expect(doc.querySelector("h2")?.textContent).toBe("Key figures");
  });

  it("has one h1, the subtitle, the Data Bank button, and the photo with its credit beside the figures", () => {
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    expect(doc.querySelector('.home-head a[href="/data-bank"]')?.textContent?.trim()).toBe("Explore the Data Bank");
    const photo = doc.querySelector("main .overview-photo")!;
    const img = photo.querySelector("img")!;
    expect(img.getAttribute("srcset") ?? photo.querySelector("source")?.getAttribute("srcset")).toBeTruthy();
    expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("alt")).toBeTruthy();
    expect(photo.querySelector(".caption")?.textContent).toBe(site.homeCaption);
    // The author comes from the data, so replacing the photo does not break this test.
    const author = loadData("data").images.find((i) => i.id === "hero")!.author;
    expect(photo.querySelector(".photo-credit")?.textContent).toContain(author);
  });

  it("shows the key figures as five cards, each with its source", () => {
    const cards = [...doc.querySelectorAll(".overview .stats li")];
    expect(cards.map((c) => c.querySelector("h3")?.textContent)).toEqual(["People", "Towns", "Homes", "Land", "Town living"]);
    for (const c of cards) expect(c.querySelector(".source-note"), c.textContent ?? "").not.toBeNull();
  });

  it("has four tiles, each a single link, in order, with no 'official'", () => {
    const tiles = [...doc.querySelectorAll(".tile-band a.tile")];
    expect(tiles.map((t) => t.getAttribute("href"))).toEqual(["/data-bank/people", "/atlas", "/data-bank/economy/", "/towns"]);
    expect(tiles.map((t) => t.getAttribute("data-tone"))).toEqual(["people", "land", "economy", "towns"]);
    for (const t of tiles) {
      expect(t.querySelectorAll("a")).toHaveLength(0);
      expect(t.textContent).not.toMatch(/official/i);
    }
  });
});

describe("homepage with fixture data (dist-fixture, no images.csv rows)", () => {
  const fx = new JSDOM(readFileSync("dist-fixture/index.html", "utf8")).window.document;
  it("renders the heading and figures without a photo, with title, subtitle and button", () => {
    expect(fx.querySelector("main .overview-photo")).toBeNull();
    expect(fx.querySelector("main h1")?.textContent).toBe(site.name);
    expect(fx.querySelector(".home-head")?.textContent).toContain("Open data, maps and facts");
    expect(fx.querySelector('.home-head a[href="/data-bank"]')).not.toBeNull();
    expect(fx.querySelector(".overview .stats")).not.toBeNull();
  });
  it("tile figures show a value with source and year, or the pending notice", () => {
    expect(fx.querySelectorAll(".tile-band a.tile")).toHaveLength(4);
    const figs = [...fx.querySelectorAll(".tile-band .tile-figure")];
    expect(figs).toHaveLength(4);
    for (const f of figs) {
      if (f.querySelector(".pending")) continue;
      expect(f.querySelector(".tile-value")?.textContent?.trim()).toBeTruthy();
      expect(f.querySelector(".source-note")?.textContent).toMatch(/Source:.*\d{4}/);
    }
  });
});

describe("homepage tile figures with real data", () => {
  it("shows the size of the economy on the Economy tile, with source, year and licence", () => {
    const data = loadData("data");
    const point = latest(data, provinceOf(data).id, "gdp_current_php")!;
    const fig = doc.querySelector('.tile-band a.tile[href="/data-bank/economy/"] .tile-figure')!;
    expect(fig).not.toBeNull();
    // The words after the unit say what the money is, so it is not read as a government budget.
    expect(fig.querySelector(".tile-value")?.textContent).toBe(`${formatValue(point.value, "gdp_current_php", data)} produced in a year`);
    const note = fig.querySelector(".source-note")!.textContent!.replace(/\s+/g, " ");
    expect(note).toContain(data.sources.find((s) => s.id === point.source)!.short_name);
    expect(note).toContain(String(point.year));
    expect(note).toContain("Licence: none stated by PSA");
  });

  it("shows the towns tile as '<n> towns · <n> barangays' with source, year and licence when data exists", () => {
    const t = doc.querySelector('.tile-band a.tile[href="/towns"]')!;
    const fig = t.querySelector(".tile-figure")!;
    expect(fig).not.toBeNull();
    if (fig.querySelector(".pending")) return; // data pending: notice instead of numbers
    expect(fig.querySelector(".tile-value")?.textContent).toMatch(/\d[\d,]* towns · \d[\d,]* barangays/);
    expect(fig.querySelector(".source-note")?.textContent).toMatch(/Licence:/);
  });
});

describe("homepage components", () => {
  it("overview and tile CSS use token variables only (no literal minmax widths or 2px)", () => {
    for (const f of ["src/components/HomeOverview.astro", "src/components/TileBand.astro"]) {
      const css = readFileSync(f, "utf8").match(/<style>([\s\S]*?)<\/style>/)![1];
      expect(css, f).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, f).not.toMatch(/\b2px\b/);
    }
  });
  it("the homepage reads tiles from the shared config", () => {
    const src = readFileSync("src/pages/index.astro", "utf8");
    expect(src).toContain("HOME_TILES");
  });
});

describe("licence, last-checked date and about notes (built pages)", () => {
  const page = (f: string) => new JSDOM(readFileSync(f, "utf8")).window.document;
  const text = (d: Document) => d.body.textContent!.replace(/\s+/g, " ");
  const iso = readFileSync("data/last-checked.txt", "utf8").trim();
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const phrase = `Figures last checked on ${d} ${months[m - 1]} ${y}`;

  it("shows the last-checked date in the footer of every page and on Sources", () => {
    for (const f of ["dist/index.html", "dist/about/index.html", "dist/sources/index.html", "dist/contact/index.html"]) {
      expect(page(f).querySelector("footer")!.textContent, f).toContain(phrase);
    }
    expect(page("dist/sources/index.html").querySelector("main")!.textContent).toContain(phrase);
  });
  it("Credits explains how the content may be used, without claiming a PSA licence", () => {
    const t = text(page("dist/credits/index.html"));
    expect(t).toContain("Using this site's content");
    expect(t).toContain("CC BY 4.0");
    expect(t).toContain("no licence is stated on the OpenSTAT portal");
    expect(t).toContain("Software credits");
  });
  it("About has the plain-language notes and links to the licence info", () => {
    const d = page("dist/about/index.html");
    const t = text(d);
    expect(t).toMatch(/English only/i);
    expect(t).toMatch(/no analytics, cookies or tracking/i);
    expect(t).toMatch(/one person/i);
    expect(d.querySelector('main a[href="/credits#content-use"]')).not.toBeNull();
  });
});

describe("page banners and footer credits (every built page)", () => {
  const files = readdirSync("dist", { recursive: true })
    .map((f) => String(f).replaceAll("\\", "/"))
    .filter((f) => f.endsWith(".html") && !f.startsWith("pagefind/"));
  const all = files.map((f) => [f, new JSDOM(readFileSync(`dist/${f}`, "utf8")).window.document] as const);
  // The small pages Astro writes at old addresses (astro.config.mjs redirects) only forward to the new page, so
  // banner, heading, landmark and breadcrumb rules cannot apply to them. They are checked in people-tab.test.ts.
  const isForward = (d: Document) => d.querySelector('meta[http-equiv="refresh"]') !== null;
  const pages = all.filter(([, d]) => !isForward(d));

  it("finds all the built pages, and only the five old addresses forward", () => {
    expect(files.length).toBeGreaterThanOrEqual(22);
    expect(all.filter(([, d]) => isForward(d)).map(([f]) => f).sort()).toEqual(["data-bank/economic/index.html", "data-bank/environmental/index.html", "data-bank/infrastructure/index.html", "data-bank/other/index.html", "data-bank/social/index.html"]);
  });

  it("each page has exactly one h1, inside .page-banner in main; the homepage has its own heading instead", () => {
    for (const [f, d] of pages) {
      expect(d.querySelectorAll("h1"), f).toHaveLength(1);
      if (f === "index.html") {
        expect(d.querySelector(".page-banner"), f).toBeNull();
      } else {
        expect(d.querySelectorAll(".page-banner"), f).toHaveLength(1);
        expect(d.querySelector("main > .page-banner:first-child h1"), f).not.toBeNull();
        expect(d.querySelector(".hero, .tile-band"), f).toBeNull();
      }
    }
  });

  it("each page has one header and one footer, from Base, and the footer links to the photo credits", () => {
    for (const [f, d] of pages) {
      expect(d.querySelectorAll("header"), f).toHaveLength(1);
      expect(d.querySelectorAll("footer"), f).toHaveLength(1);
      expect(d.querySelector('footer a[href="/sources#photo-credits"]')?.textContent, f).toBe("Photo credits");
      // The Report a mistake link appears only once a Web3Forms key turns the form on.
      const report = d.querySelector('footer a[href="/contact#report"]');
      if (site.contact?.formKey) expect(report?.textContent, f).toBe("Report a mistake");
      else expect(report, f).toBeNull();
    }
  });

  it("no page source declares its own h1, header or footer, or repeats Base's shared CSS", () => {
    const sources = readdirSync("src/pages", { recursive: true })
      .map((f) => String(f).replaceAll("\\", "/"))
      .filter((f) => f.endsWith(".astro"));
    for (const f of sources) {
      const src = readFileSync(`src/pages/${f}`, "utf8");
      expect(src, f).not.toMatch(/<(h1|header|footer)\b|SiteHeader|SiteFooter/);
      const css = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, f).not.toMatch(/\.(page-banner|intro|entries|figures|notes|search-form|search-row|btn)(?![\w-])/);
      if (f !== "index.astro") expect(src, f).toContain("<PageBanner");
    }
  });

  it("breadcrumbs sit in the banner, once, on category, town, barangay and barangay map pages only", () => {
    for (const [f, d] of pages) {
      // A barangay page also links to its town; that trail is checked in barangay-pages.test.ts.
      const parent =
        f.match(/^(data-bank|towns)\/(?:[^/]+\/){1,2}index\.html$/)?.[1] ??
        (f === "atlas/barangays/index.html" ? "atlas" : undefined);
      const crumbs = d.querySelectorAll('nav[aria-label="Breadcrumb"]');
      expect(crumbs, f).toHaveLength(parent ? 1 : 0);
      if (!parent) continue;
      expect(d.querySelector(`.page-banner nav[aria-label="Breadcrumb"] a[href="/${parent}"]`)?.textContent, f).toBe(
        { towns: "All towns", "data-bank": "All categories", atlas: "Atlas" }[parent],
      );
      expect([...d.querySelectorAll("main a")].filter((a) => a.getAttribute("href") === `/${parent}`), f).toHaveLength(1);
    }
  });

  it("Search keeps its title indexable and its lede out of the index", () => {
    const d = pages.find(([f]) => f === "search/index.html")![1];
    expect(d.querySelector(".page-banner h1")?.closest("[data-pagefind-ignore]")).toBeNull();
    expect(d.querySelector(".page-banner .intro")?.hasAttribute("data-pagefind-ignore")).toBe(true);
    expect([...d.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(["Search the site", "Results"]);
  });
});

describe("births and deaths on each town page (real data)", () => {
  const data = loadData("data");
  const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  for (const town of data.places.filter((p) => p.type === "municipality")) {
    it(`${town.name} shows its own births and deaths with source and year`, () => {
      const page = new JSDOM(readFileSync(`dist/towns/${town.id}/index.html`, "utf8")).window.document;
      const section = [...page.querySelectorAll("main > section")].find((s) => s.querySelector("h2")?.textContent === "Births and deaths")!;
      expect(section).toBeDefined();
      const figures = [...section.querySelectorAll(".key-figure")];
      expect(figures.map((f) => f.querySelector(".label")!.textContent)).toEqual(["Births", "Deaths"]);
      ["births_registered", "deaths_registered"].forEach((id, i) => {
        const point = latest(data, town.id, id)!;
        expect(squash(figures[i].querySelector(".value")!.textContent)).toBe(formatValue(point.value, id, data));
        expect(figures[i].querySelector(".year")!.textContent).toBe(String(point.year));
        expect(figures[i].querySelector(".source-note")!.textContent).toContain(String(point.year));
      });
      expect([...section.querySelectorAll("p")].map((p) => squash(p.textContent))).toContain(
        "Registered births and deaths; the latest year can still rise as late registrations come in.",
      );
    });
  }
});

describe("births and deaths on a town page with no figures (dist-fixture)", () => {
  it("shows the pending notice in place of the births and deaths figures", () => {
    const page = new JSDOM(readFileSync("dist-fixture/towns/testtown/index.html", "utf8")).window.document;
    const section = [...page.querySelectorAll("main > section")].find((s) => s.querySelector("h2")?.textContent === "Births and deaths")!;
    expect(section).toBeDefined();
    const figures = [...section.querySelectorAll(".key-figure")];
    expect(figures.map((f) => f.querySelector(".label")!.textContent)).toEqual(["Births", "Deaths"]);
    for (const f of figures) {
      expect(f.querySelector(".pending")!.textContent).toBe("Data pending");
      expect(f.querySelector(".value")).toBeNull();
    }
  });
});
