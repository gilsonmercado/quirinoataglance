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
