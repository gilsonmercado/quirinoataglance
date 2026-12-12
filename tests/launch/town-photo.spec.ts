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

describe("town page photo spacing", () => {
  for (const town of ["cabarroguis", "diffun"]) {
    for (const width of [320, 1280]) {
      it(`${town} at ${width}px: a gap between banner and photo, no sideways scroll`, async () => {
        const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
        await page.goto(`${origin}/towns/${town}/`, { waitUntil: "networkidle" });
        const m = await page.evaluate(() => {
          const banner = document.querySelector(".page-banner")!.getBoundingClientRect();
          const photo = document.querySelector("main figure.photo")!.getBoundingClientRect();
          const next = document.querySelector("main section")!.getBoundingClientRect();
          return {
            above: photo.top - banner.bottom,
            below: next.top - photo.bottom,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        expect(m.above).toBeGreaterThan(8);
        expect(m.below).toBeGreaterThan(8);
        expect(m.overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});
