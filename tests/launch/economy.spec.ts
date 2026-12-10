import { chromium, type Browser } from "playwright";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveDist } from "./helpers";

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

describe("economy page tables", () => {
  // A phone shows no scrollbar, so a row hidden inside a table's own scroll box is easy to miss.
  for (const width of [320, 1280]) {
    it(`shows every industry without scrolling inside the table, at ${width} px`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.goto(`${origin}/data-bank/economic/`, { waitUntil: "networkidle" });
      const box = await page.locator(".industries .table-wrap").evaluate((w) => ({
        rows: w.querySelectorAll("tbody tr").length,
        hidden: w.scrollHeight - w.clientHeight,
      }));
      await page.close();
      expect(box.rows).toBe(16);
      expect(box.hidden).toBeLessThanOrEqual(0);
    });
  }
});

describe("people page yearly births and deaths table", () => {
  it("does not scroll sideways inside its box at 320 px", async () => {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    await page.goto(`${origin}/data-bank/social/`, { waitUntil: "networkidle" });
    const box = await page
      .locator(".chart-with-table", { has: page.locator("h3", { hasText: "Births and deaths each year" }) })
      .locator(".table-wrap")
      .evaluate((w) => ({ wide: w.scrollWidth, shown: w.clientWidth }));
    await page.close();
    expect(box.wide).toBeLessThanOrEqual(box.shown);
  });
});
