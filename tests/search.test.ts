// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";
import { toResultItem, renderResults, countMessage } from "../src/scripts/search";

const html = readFileSync("dist/search/index.html", "utf8");
const doc = new JSDOM(html).window.document;

describe("search page (built dist/search/index.html)", () => {
  it("has a Pagefind index in dist/pagefind", () => {
    expect(existsSync("dist/pagefind/pagefind.js")).toBe(true);
  });

  it("has one h1 and a labelled search input named q", () => {
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    const input = doc.querySelector('input[type="search"][name="q"]')!;
    expect(input).not.toBeNull();
    const label = doc.querySelector(`label[for="${input.id}"]`);
    expect(input.id).not.toBe("");
    expect(label).not.toBeNull();
    const form = input.closest("form")!;
    expect(form.getAttribute("method")).toBe("get");
    expect(form.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it("has a polite status live region for the count", () => {
    const live = doc.querySelector('[aria-live="polite"][role="status"]');
    expect(live).not.toBeNull();
  });

  it("has a no-JS fallback sentence and real links", () => {
    const fb = doc.querySelector("#search-fallback")!;
    expect(fb.textContent).toContain("Search is not available right now.");
    for (const href of ["/data-bank", "/towns", "/atlas"]) {
      expect(doc.querySelector(`main a[href="${href}"]`), href).not.toBeNull();
    }
    expect(fb.querySelectorAll("a")).toHaveLength(3);
    expect(doc.querySelectorAll("[download]")).toHaveLength(0);
  });

  it("puts data-pagefind-body on main only", () => {
    const marked = [...doc.querySelectorAll("[data-pagefind-body]")];
    expect(marked).toHaveLength(1);
    expect(marked[0].tagName).toBe("MAIN");
    expect(doc.querySelector("header [data-pagefind-body], footer [data-pagefind-body]")).toBeNull();
  });

  it("homepage form action points at /search", () => {
    const home = new JSDOM(readFileSync("dist/index.html", "utf8")).window.document;
    expect(home.querySelector('form[action="/search"]')).not.toBeNull();
  });

  it("uses the site name from config in the title", () => {
    expect(doc.title).toContain(site.name);
  });

  it("page CSS and script use tokens only", () => {
    const src = readFileSync("src/pages/search.astro", "utf8");
    const css = src.match(/<style>([\s\S]*?)<\/style>/)![1];
    const js = readFileSync("src/scripts/search.ts", "utf8");
    for (const s of [css, js]) {
      expect(s).not.toMatch(/\b\d+(px|rem|em)\b/);
      expect(s).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(s).not.toMatch(/rgba?\(/);
    }
    expect(css).not.toMatch(/minmax\(\s*[\d.]/);
    expect(css).not.toMatch(/:focus/);
    expect(src).not.toMatch(/<style[^>]*>[\s\S]*?\bsection\b\s*[{,>]/);
  });
});

describe("search script source guard", () => {
  it("never uses HTML-string sinks or dynamic code", () => {
    const src = readFileSync("src/scripts/search.ts", "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    for (const bad of [/innerHTML/, /outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\(/, /new Function/]) {
      expect(src, String(bad)).not.toMatch(bad);
    }
  });
});

describe("result rendering", () => {
  it("turns a Pagefind result into title, url and plain excerpt", () => {
    const item = toResultItem({
      url: "/towns/x/",
      meta: { title: "Town X" },
      excerpt: "People in <mark>Town</mark> X &amp; nearby",
    });
    expect(item).toEqual({ url: "/towns/x/", title: "Town X", excerpt: "People in Town X & nearby" });
  });

  it("parses excerpts inertly: no elements created, no handlers run", () => {
    (globalThis as any).__pwned = false;
    const nasty = [
      '<img src=x onerror="globalThis.__pwned=true">hi',
      "<script>globalThis.__pwned=true</script>text",
    ];
    for (const excerpt of nasty) {
      const item = toResultItem({ url: "/a/", meta: { title: "<b>T</b>" }, excerpt });
      expect(item.excerpt).not.toContain("<");
      const ul = document.createElement("ul");
      renderResults(ul, [item]);
      expect(ul.querySelectorAll("img,script,b")).toHaveLength(0);
    }
    expect((globalThis as any).__pwned).toBe(false);
  });

  it("excerpt parsing goes through DOMParser and yields exact plain text", () => {
    delete (window as any).__pwned;
    const spy = vi.spyOn(DOMParser.prototype, "parseFromString");
    const input = '<img src=x onerror="window.__pwned=true">hi<script>window.__pwned=true</script> there';
    const expected =
      new DOMParser().parseFromString(input, "text/html").body.textContent!.trim();
    spy.mockClear();
    const item = toResultItem({ url: "/a/", meta: { title: "T" }, excerpt: input });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    expect(item.excerpt).toBe(expected);
    expect(item.excerpt).toBe("hiwindow.__pwned=true there");
    expect((window as any).__pwned).toBeUndefined();
  });

  it("handles a result with no excerpt and no title", () => {
    const item = toResultItem({ url: "/a/", meta: {}, excerpt: "" });
    expect(item.excerpt).toBe("");
    expect(item.title).toBe("/a/");
  });

  it("renders li > h3 > a and p, omitting p when no excerpt", () => {
    const ul = document.createElement("ul");
    renderResults(ul, [
      { url: "/a/", title: "A", excerpt: "text" },
      { url: "/b/", title: "B", excerpt: "" },
    ]);
    const lis = ul.querySelectorAll("li");
    expect(lis).toHaveLength(2);
    expect(lis[0].querySelector("h3 > a")?.getAttribute("href")).toBe("/a/");
    expect(lis[0].querySelector("p")?.textContent).toBe("text");
    expect(lis[1].querySelector("p")).toBeNull();
  });

  it("renders nothing for zero results and announces No results", () => {
    const ul = document.createElement("ul");
    renderResults(ul, []);
    expect(ul.children).toHaveLength(0);
    expect(countMessage(0)).toBe("No results");
    expect(countMessage(1)).toBe("1 result");
    expect(countMessage(3)).toBe("3 results");
  });
});
