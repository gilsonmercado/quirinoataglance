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
    expect(doc.body.textContent).toContain(site.tagline);
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
  });

  it("has neutral h2 and no digit in the Towns sentence", () => {
    expect(doc.querySelector("h2")?.textContent).toBe("Key figures");
    const towns = doc.querySelector('main a[href="/towns"]')!.closest("li")!;
    expect(towns.querySelector("p")?.textContent).not.toMatch(/\d/);
  });

  it("page CSS uses token variables only (no literal minmax widths or 2px)", () => {
    const src = readFileSync("src/pages/index.astro", "utf8");
    const css = src.match(/<style>([\s\S]*?)<\/style>/)![1];
    expect(css).not.toMatch(/minmax\(\s*[\d.]/);
    expect(css).not.toMatch(/\b2px\b/);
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
