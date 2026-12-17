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
  for (const path of ["/data-bank/people/", "/data-bank/places/", "/data-bank/land/", "/sources/", "/history/"]) {
    it(`${path}: the page does not scroll sideways at 360 px`, async () => {
      const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await context.newPage();
      await page.goto(origin + path, { waitUntil: "networkidle" });
      const m = await page.evaluate(() => {
        const ul = document.querySelector("nav.tab-bar ul") as HTMLElement;
        return { page: document.documentElement.scrollWidth, overflowX: getComputedStyle(ul).overflowX };
      });
      await context.close();
      expect(m.page).toBeLessThanOrEqual(360);
      expect(m.overflowX).toBe("auto"); // a long list scrolls inside itself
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

describe("Places tab map", () => {
  it("with JavaScript off, the People shading is on and its legend is visible", async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(origin + "/data-bank/places/");
    expect(await page.locator("#tm-people").isChecked()).toBe(true);
    expect(await page.locator(".leg-people").isVisible()).toBe(true);
    expect(await page.locator(".leg-density").isVisible()).toBe(false);
    await context.close();
  });

  it("Tab reaches the shading radios and ArrowRight switches to People per km2", async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto(origin + "/data-bank/places/", { waitUntil: "networkidle" });
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate(() => document.activeElement?.id === "tm-people")) break;
    }
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("tm-people");
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("tm-density");
    expect(await page.locator("#tm-density").isChecked()).toBe(true);
    expect(await page.locator(".leg-density").isVisible()).toBe(true);
    expect(await page.locator(".leg-people").isVisible()).toBe(false);
    await context.close();
  });
});
