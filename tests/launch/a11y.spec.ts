import AxeBuilder from "@axe-core/playwright";
import { chromium, type Browser } from "playwright";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchPages, serveDist, urlOf } from "./helpers";

// WCAG 2.0 and 2.1, levels A and AA.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const WIDTHS = [320, 1280];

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

async function violations(path: string, width: number, html?: string) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  try {
    if (html) await page.setContent(html);
    else await page.goto(origin + path, { waitUntil: "networkidle" });
    const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    return result.violations.map(
      (v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
    );
  } finally {
    await context.close();
  }
}

describe("axe-core, WCAG 2.1 A and AA, real Chromium", () => {
  it("can fail: reports a missing alt and a low-contrast colour", async () => {
    const bad =
      '<html lang="en"><head><title>t</title></head><body><main><img src="x.png">' +
      '<p style="color:#bbb;background:#fff">faint</p></main></body></html>';
    const found = (await violations("", 320, bad)).join("\n");
    expect(found).toContain("image-alt");
    expect(found).toContain("color-contrast");
  });

  for (const file of launchPages()) {
    const path = urlOf(file);
    for (const width of WIDTHS) {
      it(`${path} at ${width}px has no violations`, async () => {
        expect(await violations(path, width)).toEqual([]);
      });
    }
  }
});

describe("no sideways scrolling at 320px", () => {
  for (const file of launchPages()) {
    const path = urlOf(file);
    it(`${path} fits`, async () => {
      const context = await browser.newContext({ viewport: { width: 320, height: 900 } });
      const page = await context.newPage();
      try {
        await page.goto(origin + path, { waitUntil: "networkidle" });
        const [content, window] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.clientWidth,
        ]);
        expect(content).toBeLessThanOrEqual(window);
      } finally {
        await context.close();
      }
    });
  }
});

