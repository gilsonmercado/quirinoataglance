import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { TABS } from "../src/config/tabs";

const page = (path: string) => new JSDOM(readFileSync(`dist/${path ? path + "/" : ""}index.html`, "utf8")).window.document;

describe("tab bar on built pages", () => {
  it("shows the tab bar, with the right tab current, on every page a tab points to", () => {
    for (const [path, id] of [
      ["data-bank", "overview"],
      ["data-bank/social", "people"],
      ["data-bank/infrastructure", "places"],
      ["data-bank/environmental", "land"],
      ["data-bank/economic", "economy"],
      ["government", "government"],
      ["history", "history"],
      ["sources", "sources"],
    ]) {
      const doc = page(path);
      expect(doc.querySelectorAll("nav.tab-bar"), path).toHaveLength(1);
      const current = doc.querySelectorAll('nav.tab-bar [aria-current="page"]');
      expect(current, path).toHaveLength(1);
      expect(current[0].textContent?.trim(), path).toBe(TABS.find((t) => t.id === id)!.label);
    }
  });
  it("does not show the tab bar elsewhere", () => {
    for (const path of ["", "towns", "atlas", "about", "contact", "data-bank/institutional"]) {
      expect(page(path).querySelectorAll("nav.tab-bar"), path || "home").toHaveLength(0);
    }
  });
  it("does not send the tab bar's styles to a category page without the bar", () => {
    for (const path of ["data-bank/institutional", "data-bank/other"]) {
      const doc = page(path);
      const sheets = [...doc.querySelectorAll('link[rel="stylesheet"]')].map((l) => readFileSync(`dist${l.getAttribute("href")}`, "utf8"));
      const inline = [...doc.querySelectorAll("style")].map((el) => el.textContent);
      expect([...sheets, ...inline].join(""), path).not.toContain(".tab-bar");
    }
  });
  it("draws the focus ring inside the link, so the scrolling list does not clip it", () => {
    const src = readFileSync("src/components/TabBar.astro", "utf8");
    expect(src).toMatch(/\.tab-bar a:focus-visible\s*\{\s*outline-offset:\s*calc\(-1 \* var\(--focus-ring-width\)\);/);
  });
});
