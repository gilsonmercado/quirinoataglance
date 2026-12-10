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

// axe cannot see through a photo, so the hero text contrast is computed from real rendered pixels:
// hide the text, screenshot the box each text element occupies (photo plus overlay as rendered),
// take the brightest 99th-percentile pixel luminance and compare it with white text (WCAG 2.1 ratio).
describe("hero text contrast over the photo and overlay (real pixels)", () => {
  const MIN = 4.5;
  async function ratios(width: number, blockImage = false) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    try {
      if (blockImage) await page.route(/\.(jpe?g|webp|avif)(\?|$)/, (r) => r.abort());
      await page.goto(origin + "/", { waitUntil: blockImage ? "load" : "networkidle" });
      const boxes = await page.evaluate(() => {
        const hero = document.querySelector(".hero")!;
        const out: { name: string; x: number; y: number; width: number; height: number }[] = [];
        for (const [name, sel] of [["h1", "h1"], ["subtitle", ".hero-subtitle"], ["credit", ".photo-credit"]] as const) {
          const el = hero.querySelector(sel);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          out.push({ name, x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height });
        }
        return out;
      });
      await page.addStyleTag({
        content: ".hero * { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; }",
      });
      const decoder = await context.newPage();
      const result: Record<string, number> = {};
      for (const b of boxes) {
        const png = await page.screenshot({ clip: { x: b.x, y: b.y, width: b.width, height: b.height }, fullPage: true });
        const lum = await decoder.evaluate(async (b64) => {
          const img = new Image();
          img.src = "data:image/png;base64," + b64;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const g = c.getContext("2d")!;
          g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data;
          const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          const ls: number[] = [];
          for (let i = 0; i < d.length; i += 4) ls.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
          ls.sort((a, z) => a - z);
          return ls[Math.min(ls.length - 1, Math.floor(ls.length * 0.99))];
        }, png.toString("base64"));
        result[b.name] = 1.05 / (lum + 0.05); // white text: (1 + 0.05) / (L + 0.05)
      }
      return result;
    } finally {
      await context.close();
    }
  }
  for (const width of WIDTHS) {
    it(`white title, subtitle and credit pass 4.5:1 over the photo at ${width}px`, async () => {
      const r = await ratios(width);
      console.log(`hero contrast ${width}px`, JSON.stringify(r));
      expect(Object.keys(r).sort()).toEqual(["credit", "h1", "subtitle"]);
      for (const [name, ratio] of Object.entries(r)) expect(ratio, name).toBeGreaterThanOrEqual(MIN);
    });
  }
  it("the fallback background (image blocked) also passes at 320px", async () => {
    const r = await ratios(320, true);
    console.log("hero contrast fallback 320px", JSON.stringify(r));
    for (const [name, ratio] of Object.entries(r)) expect(ratio, name).toBeGreaterThanOrEqual(MIN);
  });
});
