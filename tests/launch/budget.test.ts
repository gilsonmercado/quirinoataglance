import { chromium, type Browser } from "playwright";
import type { Server } from "node:http";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { builtPages, serveDist, urlOf } from "./helpers";

// Gzip budget per page: the HTML plus every CSS and JS file the page actually loads
// on first view (measured in Chromium). Pagefind's search index and WASM are fetched
// only when someone searches, so they are excluded. Photos are not used.
// Measured on 2026-12-09 with empty data: ordinary pages 2.3 to 4.2 KB, /atlas/ 55.8 KB.
export const BUDGET_BYTES = 20 * 1024; // pages with no chart or map library
export const HEAVY_BUDGET_BYTES = 110 * 1024; // pages that load Chart.js or Leaflet (Atlas, pages with charts)
const isHeavy = (files: Record<string, number>) => Object.keys(files).some((f) => /leaflet|chart/i.test(f));
export const limitFor = (w: { files: Record<string, number> }) => (isHeavy(w.files) ? HEAVY_BUDGET_BYTES : BUDGET_BYTES);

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

type Weight = { total: number; files: Record<string, number> };

async function measure(path: string): Promise<Weight> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const bodies: Promise<[string, number] | null>[] = [];
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (url.origin !== origin || url.pathname.startsWith("/pagefind/")) return;
    const type = res.headers()["content-type"] ?? "";
    if (!/html|css|javascript/.test(type)) return;
    bodies.push(res.body().then((b) => [url.pathname, gzipSync(b).length] as [string, number], () => null));
  });
  await page.goto(origin + path, { waitUntil: "networkidle" });
  const sizes = (await Promise.all(bodies)).filter((x): x is [string, number] => x !== null);
  await page.context().close();
  const files = Object.fromEntries(sizes);
  return { total: sizes.reduce((s, [, n]) => s + n, 0), files };
}

describe("page weight (gzip)", () => {
  it("can fail: the measurement counts loaded scripts, and over-budget is detected", async () => {
    const atlas = await measure("/atlas/");
    const home = await measure("/");
    expect(atlas.total).toBeGreaterThan(home.total);
    expect(Object.keys(atlas.files).some((f) => /leaflet/.test(f))).toBe(true);
    expect(limitFor(atlas)).toBe(HEAVY_BUDGET_BYTES);
    expect(limitFor(home)).toBe(BUDGET_BYTES);
    // A page that weighed what the Atlas weighs would fail the ordinary budget.
    expect(atlas.total).toBeGreaterThan(BUDGET_BYTES);
  });

  for (const file of builtPages()) {
    const path = urlOf(file);
    it(`${path} stays under its budget`, async () => {
      const w = await measure(path);
      const limit = limitFor(w);
      console.log(`${path}\t${w.total}\t${(w.total / 1024).toFixed(1)} KB (limit ${limit / 1024} KB)`);
      expect(w.total, JSON.stringify(w.files)).toBeLessThan(limit);
    });
  }
});
