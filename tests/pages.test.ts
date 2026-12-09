import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";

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
    const figs = [...doc.querySelectorAll(".key-figure")];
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
    expect(doc.querySelector(".hero")?.textContent).toContain("Open data, maps and facts on Quirino province, in plain words.");
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
  });

  it("has a neutral first h2 (Key figures); tiles are not headings", () => {
    expect(doc.querySelector("h2")?.textContent).toBe("Key figures");
  });

  it("hero is the only h1, with subtitle, Data Bank CTA, photo with srcset and credit", () => {
    const hero = doc.querySelector("main .hero")!;
    expect(hero).not.toBeNull();
    expect(hero.querySelectorAll("h1")).toHaveLength(1);
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    const cta = hero.querySelector('a[href="/data-bank"]')!;
    expect(cta.textContent?.trim()).toBe("Explore the Data Bank");
    const img = hero.querySelector("img")!;
    expect(img).not.toBeNull();
    const srcset = img.getAttribute("srcset") ?? hero.querySelector("source")?.getAttribute("srcset");
    expect(srcset).toBeTruthy();
    expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
    expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(hero.querySelector(".photo-credit")?.textContent).toContain("Richardsmarcelo");
  });

  it("has four tiles, each a single link, in order, with no 'official'", () => {
    const tiles = [...doc.querySelectorAll(".tile-band a.tile")];
    expect(tiles.map((t) => t.getAttribute("href"))).toEqual(["/data-bank/social", "/atlas", "/data-bank/economic", "/towns"]);
    expect(tiles.map((t) => t.getAttribute("data-tone"))).toEqual(["people", "land", "economy", "towns"]);
    for (const t of tiles) {
      expect(t.querySelectorAll("a")).toHaveLength(0);
      expect(t.textContent).not.toMatch(/official/i);
    }
    expect(tiles[2].querySelector(".tile-figure")).toBeNull();
  });
});

describe("homepage with fixture data (dist-fixture, no images.csv rows)", () => {
  const fx = new JSDOM(readFileSync("dist-fixture/index.html", "utf8")).window.document;
  it("renders the hero without an img, on the fallback background, with title, subtitle and CTA", () => {
    const hero = fx.querySelector("main .hero")!;
    expect(hero.querySelector("img")).toBeNull();
    expect(hero.querySelector("picture")).toBeNull();
    expect(hero.classList.contains("hero-fallback")).toBe(true);
    expect(hero.querySelector("h1")?.textContent).toBe(site.name);
    expect(hero.textContent).toContain("Open data, maps and facts");
    expect(hero.querySelector('a[href="/data-bank"]')).not.toBeNull();
  });
  it("tile figures show a value with source and year, or the pending notice", () => {
    expect(fx.querySelectorAll(".tile-band a.tile")).toHaveLength(4);
    const figs = [...fx.querySelectorAll(".tile-band .tile-figure")];
    expect(figs).toHaveLength(3);
    for (const f of figs) {
      if (f.querySelector(".pending")) continue;
      expect(f.querySelector(".tile-value")?.textContent?.trim()).toBeTruthy();
      expect(f.querySelector(".source-note")?.textContent).toMatch(/Source:.*\d{4}/);
    }
  });
});

describe("homepage tile figures with real data", () => {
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
  it("hero and tile CSS use token variables only (no literal minmax widths or 2px)", () => {
    for (const f of ["src/components/Hero.astro", "src/components/TileBand.astro"]) {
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
  it("Sources explains how the content may be used, without claiming a PSA licence", () => {
    const t = text(page("dist/sources/index.html"));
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
    expect(d.querySelector('main a[href="/sources#content-use"]')).not.toBeNull();
  });
});
