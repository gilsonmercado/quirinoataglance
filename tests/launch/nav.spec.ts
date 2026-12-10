import { chromium, type Browser, type Page } from "playwright";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveDist } from "./helpers";
import { site } from "../../src/config/site";
import { buildNav, flatLinks } from "../../src/lib/nav";
import { loadData } from "../../src/lib/data";

const NAV = buildNav(site.nav, loadData());
const TOTAL_LINKS = flatLinks(NAV).length + 2; // plus Search and the Data Bank button
const GROUP_LINKS = NAV.flatMap((n) => ("items" in n ? n.items : [])).length;

let browser: Browser;
let server: Server;
let origin: string;

beforeAll(async () => {
  ({ server, origin } = await serveDist());
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function open(width: number, opts: { js?: boolean; path?: string } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: opts.js ?? true });
  const page = await context.newPage();
  await page.goto(origin + (opts.path ?? "/"), { waitUntil: "networkidle" });
  return { page, close: () => context.close() };
}

const GROUPS = ["About", "Data", "Atlas", "Towns"];
const openGroups = (page: Page) => page.$$eval("nav details[open] > summary", (s) => s.map((x) => x.textContent?.trim()));
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");

describe("dropdown menus at desktop width", () => {
  it("starts with every group closed and the Menu button hidden", async () => {
    const { page, close } = await open(1280);
    try {
      expect(await openGroups(page)).toEqual([]);
      expect(await page.locator(".menu-button").isVisible()).toBe(false);
      expect(await page.locator("nav details > ul").first().isVisible()).toBe(false);
    } finally {
      await close();
    }
  });

  it("Enter and Space open each group; Escape closes it (sanity: focus stays on the trigger)", async () => {
    const { page, close } = await open(1280);
    try {
      for (const name of GROUPS) {
        await page.locator("nav summary", { hasText: name }).focus();
        expect(await focused(page)).toBe(name);
        for (const key of ["Enter", "Space"]) {
          await page.keyboard.press(key);
          expect(await openGroups(page), `${name} ${key}`).toEqual([name]);
          expect(await page.locator(`nav details:has(> summary:text-is("${name}")) a`).first().isVisible()).toBe(true);
          await page.keyboard.press("Escape");
          expect(await openGroups(page)).toEqual([]);
          expect(await focused(page)).toBe(name);
        }
      }
    } finally {
      await close();
    }
  });

  it("Escape from a link inside an open group closes it and returns focus to the trigger", async () => {
    const { page, close } = await open(1280);
    try {
      for (const name of GROUPS) {
        for (const key of ["Enter", "Space"]) {
          await page.locator("nav summary", { hasText: name }).focus();
          await page.keyboard.press(key);
          await page.keyboard.press("Tab");
          const inside = await page.evaluate(() => document.activeElement?.tagName === "A" && !!document.activeElement.closest("details"));
          expect(inside, `${name} ${key}: focus moved into the list`).toBe(true);
          await page.keyboard.press("Escape");
          expect(await openGroups(page)).toEqual([]);
          expect(await focused(page), `${name} ${key}`).toBe(name);
        }
      }
    } finally {
      await close();
    }
  });

  it("Tab key walks the menu in order and reaches each trigger", async () => {
    const { page, close } = await open(1280);
    try {
      const seen: string[] = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        const t = await focused(page);
        if (GROUPS.includes(t)) seen.push(t);
      }
      expect(seen).toEqual(GROUPS);
    } finally {
      await close();
    }
  });

  it("outside click closes; opening another group closes the first; Tab out closes", async () => {
    const { page, close } = await open(1280);
    try {
      await page.locator("nav summary", { hasText: "Data" }).click();
      expect(await openGroups(page)).toEqual(["Data"]);
      await page.locator("nav summary", { hasText: "Towns" }).click();
      expect(await openGroups(page)).toEqual(["Towns"]);
      await page.mouse.click(5, 600);
      expect(await openGroups(page)).toEqual([]);
      await page.locator("nav summary", { hasText: "About" }).focus();
      await page.keyboard.press("Enter");
      expect(await openGroups(page)).toEqual(["About"]);
      for (let i = 0; i < 5; i++) await page.keyboard.press("Tab"); // past its three links
      expect(await openGroups(page)).not.toContain("About");
    } finally {
      await close();
    }
  });

  it("the Atlas dropdown holds the two maps and marks the barangay map as the current page", async () => {
    const { page, close } = await open(1280, { path: "/atlas/barangays/" });
    try {
      const atlas = page.locator('nav details:has(> summary:text-is("Atlas"))');
      await atlas.locator("summary").click();
      expect(
        await atlas.locator("a").evaluateAll((as) => as.map((a) => [a.textContent?.trim(), a.getAttribute("href")])),
      ).toEqual([
        ["Town map", "/atlas"],
        ["Barangay map", "/atlas/barangays"],
      ]);
      expect((await atlas.locator('a[aria-current="page"]').textContent())!.trim()).toBe("Barangay map");
      expect(await atlas.locator("summary").getAttribute("aria-current")).toBe("true");
    } finally {
      await close();
    }
  });

  it("an open dropdown stays inside the viewport", async () => {
    for (const width of [900, 1280]) {
      const { page, close } = await open(width);
      try {
        if (await page.locator(".menu-button").isVisible()) continue; // collapsed at this width
        for (const name of GROUPS) {
          await page.locator("nav summary", { hasText: name }).click();
          const box = await page.locator(`nav details[open] > ul`).boundingBox();
          expect(box!.x + box!.width, `${name} at ${width}`).toBeLessThanOrEqual(width);
          expect(box!.x).toBeGreaterThanOrEqual(0);
        }
      } finally {
        await close();
      }
    }
  });
});

describe("without JavaScript", () => {
  for (const width of [1280, 320]) {
    it(`every group link is visible at ${width}px and nothing overflows`, async () => {
      const { page, close } = await open(width, { js: false });
      try {
        const links = page.locator("nav details a");
        const n = await links.count();
        expect(n).toBe(GROUP_LINKS);
        for (let i = 0; i < n; i++) expect(await links.nth(i).isVisible(), `link ${i}`).toBe(true);
        expect(await page.locator(".menu-button").isVisible()).toBe(false);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      } finally {
        await close();
      }
    });
  }
});

describe("narrow screens", () => {
  it("collapses to the Menu popover; groups show as nested lists; no overflow at 320 px", async () => {
    const { page, close } = await open(320, { path: "/towns/aglipay/" });
    try {
      expect(await page.locator(".menu-button").isVisible()).toBe(true);
      expect(await page.locator("#site-menu").isVisible()).toBe(false);
      await page.locator(".menu-button").click();
      expect(await page.locator("#site-menu").isVisible()).toBe(true);
      const links = page.locator("#site-menu a");
      const n = await links.count();
      expect(n).toBe(TOTAL_LINKS);
      // Every link is reachable by scrolling the popover; groups are open lists, not hidden.
      expect(await page.locator("#site-menu details:not([open])").count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      const box = await page.locator("#site-menu").boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320);
      await page.keyboard.press("Escape");
      expect(await page.locator("#site-menu").isVisible()).toBe(false);
    } finally {
      await close();
    }
  });
  it("header has no horizontal overflow at 320 px, closed", async () => {
    const { page, close } = await open(320);
    try {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    } finally {
      await close();
    }
  });
});
