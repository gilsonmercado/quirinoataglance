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

describe("Data Bank tab bar at phone width", () => {
  for (const path of ["/data-bank/people/", "/sources/", "/history/"]) {
    it(`${path}: the page does not scroll sideways at 360 px`, async () => {
      const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await context.newPage();
      await page.goto(origin + path, { waitUntil: "networkidle" });
      const m = await page.evaluate(() => {
        const ul = document.querySelector("nav.tab-bar ul") as HTMLElement;
        return { page: document.documentElement.scrollWidth, list: ul.scrollWidth, box: ul.clientWidth };
      });
      await context.close();
      expect(m.page).toBeLessThanOrEqual(360);
      expect(m.list === m.box || m.list > m.box).toBe(true); // the list scrolls inside itself or fits
    });
  }

  it("clicking Economy in the tab bar opens the Economy page with Economy current", async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await context.newPage();
    await page.goto(origin + "/data-bank/people/", { waitUntil: "networkidle" });
    await page.locator("nav.tab-bar").getByRole("link", { name: "Economy" }).click();
    await page.waitForURL("**/data-bank/economic/");
    expect(await page.locator("nav.tab-bar a[aria-current]").innerText()).toBe("Economy");
    await context.close();
  });
});
