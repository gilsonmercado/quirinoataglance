import { existsSync, readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { builtPages, isForwardPage, readHtml, urlOf } from "./helpers";

const FORBIDDEN: [string, RegExp][] = [
  ["Lorem", /lorem/i],
  ["Your Website", /your website/i],
  ["example.com", /example\.com/i],
  ["TODO", /\bTODO\b/],
  ["TBD", /\bTBD\b/],
  // The site is independent: "official" must not appear (whole word, any case).
  ["official", /\bofficial\b/i],
];

export function findPlaceholders(html: string): string[] {
  const doc = new JSDOM(html).window.document;
  const found = FORBIDDEN.filter(([, re]) => re.test(html)).map(([name]) => name);
  if (doc.querySelector("[download]")) found.push("download attribute");
  return found;
}

export function missingMeta(html: string): string[] {
  const doc = new JSDOM(html).window.document;
  const missing: string[] = [];
  if (!doc.title.trim()) missing.push("title");
  if (!(doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "").trim()) {
    missing.push("description");
  }
  return missing;
}

describe("placeholders and metadata", () => {
  const pages = builtPages();
  // Astro writes the forwarding pages at old addresses (astro.config.mjs redirects): a title and a link, no
  // description or favicon. They are not site pages, so the metadata rules skip them; every other rule applies.
  const sitePages = pages.filter((p) => !isForwardPage(p));

  it("no page contains placeholder text, the word 'official', or a download attribute", () => {
    const problems = pages
      .map((p) => ({ url: urlOf(p), found: findPlaceholders(readHtml(p)) }))
      .filter((r) => r.found.length > 0);
    expect(problems).toEqual([]);
  });

  it("every page has a non-empty title and meta description; a forwarding page has a title", () => {
    for (const p of pages.filter(isForwardPage)) expect(missingMeta(readHtml(p)), urlOf(p)).toEqual(["description"]);
    const problems = sitePages
      .map((p) => ({ url: urlOf(p), missing: missingMeta(readHtml(p)) }))
      .filter((r) => r.missing.length > 0);
    expect(problems).toEqual([]);
  });

  it("the owner guide and other top-level docs never use the word 'official'", () => {
    // docs/superpowers holds specs and plans that quote the rule, so only top-level docs/*.md are checked.
    const files = readdirSync("docs").filter((f) => f.endsWith(".md"));
    expect(files).toContain("UPDATING.md");
    for (const f of files) expect(readFileSync(`docs/${f}`, "utf8"), f).not.toMatch(/\bofficial\b/i);
  });

  it("every page links the favicon, and the file exists", () => {
    for (const p of sitePages) {
      expect(new JSDOM(readHtml(p)).window.document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/favicon.svg");
    }
    expect(existsSync("dist/favicon.svg")).toBe(true);
  });

  it("can fail: flags each forbidden thing and missing metadata", () => {
    const bad =
      "<html><head><title> </title></head><body>Lorem ipsum, Your Website, a@example.com, todo? TODO TBD " +
      'The Official site <a download href="/x">x</a></body></html>';
    expect(findPlaceholders(bad).sort()).toEqual(
      ["Lorem", "Your Website", "example.com", "TODO", "TBD", "official", "download attribute"].sort(),
    );
    expect(missingMeta(bad)).toEqual(["title", "description"]);
    expect(findPlaceholders("<p>Officials and unofficial</p>")).toEqual([]);
  });
});
