import { chromium, type Browser } from "playwright";
import type { Server } from "node:http";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { builtPages, DIST, isBarangayPage, isForwardPage, launchPages, readHtml, serveDist, urlOf } from "./helpers";
import { barangayHref } from "../../src/lib/barangays";
import { loadData } from "../../src/lib/data";

// Gzip budget per page: the HTML plus every CSS and JS file the page actually loads
// on first view (measured in Chromium). Pagefind's search index and WASM are fetched
// only when someone searches, so they are excluded. Images are not counted here: the hero photo has its own tier at the end of this file.
// Measured on 2026-12-09 with empty data (gzip): ordinary pages 2.4 to 4.9 KB (towns pages largest), /atlas/ 58.2 KB
// (Leaflet, the map script and the boundary GeoJSON, all counted).
// The tier is chosen by an explicit rule on the route and the page markup, never by what a page
// happens to load, so a page that wrongly pulls in a big library fails instead of getting more room.
//  - ORDINARY, 8 KB: about 1.6 times the largest measured page (4.9 KB). Room for a table or two of real
//    data, but a new library or a large inline script will trip it.
//  - ATLAS, 70 KB: every /atlas/ route. About 12 KB (20 percent) above the 58.2 KB first measured for
//    /atlas/, including the GeoJSON a map page fetches on load.
//  - CHART, 90 KB (92160 bytes): pages whose HTML contains a data-chart marker. Measured on 2026-12-10
//    with real data: the six town pages, 83577 bytes (Saguday) to 84218 bytes (Diffun, 33 barangays),
//    barangay table included, and /data-bank/social/, 84169 bytes. That leaves about 7.8 KB spare.
//  - TOWN, 8.5 KB: /towns/ and /towns/<town>/ when they have no chart; never barangay pages, never above
//    15 KB. Measured on 2026-12-10 with real data: /towns/ 8142 bytes, the only page in this tier, which
//    leaves 562 bytes for the header's next links.
//  - HOME, 10 KB: the home page (/) only, agreed with the owner on 13 December 2026 so it can show three of his
//    photos. Each photo's list of sizes (srcset) is long and does not compress. Measured that day: 8469 bytes.
//    No chart, map or other library is allowed there.
//  - TABBED, 9 KB: pages that show the Data Bank tab bar, agreed with the owner on 13 December 2026. The bar took
//    /government/ to 8465 and /sources/ to 8295 bytes gzip.
//  - TAB, 15 KB: Data Bank tab pages (/data-bank/people/), agreed with the owner on 13 December 2026 (at most 20 KB).
//    Measured that day: /data-bank/people/ 14811 bytes, only 37 bytes under 14.5 KB, so the next 0.5 KB step.
//    Each tab page has its own entry in TAB_BUDGETS, none above 20 KB (owner approved 13 December 2026). /data-bank/places/: measured 14611 bytes gzip on 2026-12-17
//    (14878 before the town map drew each town's path once), rounded up to the next 0.5 KB: 14848 bytes. People stays 15360.
//  - SOURCES, 12 KB: the Sources page, agreed with the owner on 15 December 2026 at 10 KB, raised to 12 KB on 18 December 2026 for the Economy sources; it was 9,123 bytes gzip with 93 bytes spare before the Places sources.
// Any page outside its tier that loads Leaflet or Chart.js fails. Pagefind's index and WASM load only
// when someone searches, so they are excluded.
export const ORDINARY_BUDGET_BYTES = 8 * 1024;
export const TOWN_BUDGET_BYTES = 8.5 * 1024;
export const ATLAS_BUDGET_BYTES = 70 * 1024;
export const CHART_BUDGET_BYTES = 90 * 1024;
export const HOME_BUDGET_BYTES = 10 * 1024;
export const TABBED_BUDGET_BYTES = 9 * 1024;
// Raised from 10 KB to 12 KB: owner approved 18 December 2026 (the Economy sources).
export const SOURCES_BUDGET_BYTES = 12 * 1024;
// Data Bank tab pages with real content (checked after atlas and chart, before the general tab-bar tier), each with its own budget.
export const TAB_BUDGETS: Record<string, number> = { "/data-bank/people/": 15 * 1024, "/data-bank/places/": 14.5 * 1024, "/data-bank/land/": 13.5 * 1024, "/data-bank/economy/": 14 * 1024 };
export const TAB_PATHS = Object.keys(TAB_BUDGETS);
export type Tier = "ordinary" | "town" | "atlas" | "chart" | "home" | "tab" | "tabbed" | "sources";
export const BUDGETS: Record<Tier, number> = {
  ordinary: ORDINARY_BUDGET_BYTES,
  town: TOWN_BUDGET_BYTES,
  atlas: ATLAS_BUDGET_BYTES,
  chart: CHART_BUDGET_BYTES,
  home: HOME_BUDGET_BYTES,
  tab: TAB_BUDGETS["/data-bank/people/"], // fallback only; check() uses the page's own entry in TAB_BUDGETS
  tabbed: TABBED_BUDGET_BYTES,
  sources: SOURCES_BUDGET_BYTES,
};
// The town list and the town pages; barangay pages are one level deeper and stay ordinary.
const TOWN_PATH = /^\/towns\/([^/]+\/)?$/;
const TAB_BAR = /<nav[^>]*class="[^"]*\btab-bar\b/;
export const tierFor = (path: string, html: string): Tier =>
  path.startsWith("/atlas/") ? "atlas" : html.includes("data-chart") ? "chart" : TOWN_PATH.test(path) ? "town" : path === "/" ? "home" : TAB_PATHS.includes(path) ? "tab" : path === "/sources/" ? "sources" : TAB_BAR.test(html) ? "tabbed" : "ordinary";
// The Chart.js library chunk is /_astro/chart.<hash>.js; the small ChartWithTable script is not the library.
const CHARTJS = /\/chart\.[\w-]+\.js$/;
const loads = (files: Record<string, number>, re: RegExp) => Object.keys(files).some((f) => re.test(f));
// Returns a list of problems (empty when the page is within its tier).
export function check(path: string, html: string, w: { total: number; files: Record<string, number> }): string[] {
  const tier = tierFor(path, html);
  const problems: string[] = [];
  const limit = tier === "tab" ? TAB_BUDGETS[path] : BUDGETS[tier];
  if (w.total >= limit) problems.push(`${path}: ${w.total} bytes gzip is over the ${tier} budget of ${limit}`);
  if (tier !== "atlas" && loads(w.files, /leaflet/i)) problems.push(`${path}: loads Leaflet outside the Atlas`);
  if ((tier === "ordinary" || tier === "town" || tier === "home" || tier === "tab" || tier === "tabbed" || tier === "sources") && loads(w.files, CHARTJS)) problems.push(`${path}: loads Chart.js without a data-chart marker`);
  return problems;
}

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
    // JSON counts too: the Atlas fetches its boundary GeoJSON on load.
    if (!/html|css|javascript|json/.test(type)) return;
    bodies.push(res.body().then((b) => [url.pathname, gzipSync(b).length] as [string, number], () => null));
  });
  await page.goto(origin + path, { waitUntil: "networkidle" });
  const sizes = (await Promise.all(bodies)).filter((x): x is [string, number] => x !== null);
  await page.context().close();
  const files = Object.fromEntries(sizes);
  return { total: sizes.reduce((s, [, n]) => s + n, 0), files };
}

describe("page weight (gzip)", () => {
  it("can fail: over-budget, stray Leaflet or Chart.js, and tier choice are detected", async () => {
    const atlas = await measure("/atlas/");
    const home = await measure("/");
    expect(Object.keys(atlas.files).some((f) => /leaflet/.test(f))).toBe(true);
    expect(Object.keys(atlas.files).some((f) => /\.geojson$/.test(f))).toBe(true); // GeoJSON is counted
    expect(atlas.total).toBeGreaterThan(home.total);
    expect(tierFor("/atlas/", "")).toBe("atlas");
    expect(tierFor("/atlas/barangays/", "")).toBe("atlas");
    expect(tierFor("/atlases/", "")).toBe("ordinary");
    expect(tierFor("/", '<div data-chart="{}">')).toBe("chart");
    expect(tierFor("/", "<p>x</p>")).toBe("home");
    expect(tierFor("/about/", "<p>x</p>")).toBe("ordinary");
    expect(tierFor("/government/", '<nav class="tab-bar" aria-label="Data Bank sections">')).toBe("tabbed");
    expect(tierFor("/government/", '<nav class="tab-bar astro-x" aria-label="Data Bank sections">')).toBe("tabbed");
    expect(TABBED_BUDGET_BYTES).toBe(9216);
    expect(tierFor("/data-bank/people/", "<p>x</p>")).toBe("tab");
    expect(tierFor("/data-bank/people/", '<nav class="tab-bar">')).toBe("tab");
    expect(tierFor("/data-bank/economic/", "<p>x</p>")).toBe("ordinary");
    expect(tierFor("/data-bank/people/", '<div data-chart="{}">')).toBe("chart");
    expect(tierFor("/data-bank/places/", "<p>x</p>")).toBe("tab");
    expect(tierFor("/data-bank/places/", '<div data-chart="{}">')).toBe("chart");
    expect(TAB_BUDGETS["/data-bank/people/"]).toBe(15360);
    for (const b of Object.values(TAB_BUDGETS)) expect(b).toBeLessThanOrEqual(20 * 1024);
    expect(check("/data-bank/people/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/people/"], files: {} })).toHaveLength(1);
    expect(check("/data-bank/people/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/people/"] - 1, files: {} })).toEqual([]);
    expect(check("/data-bank/places/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/places/"], files: {} })).toHaveLength(1);
    expect(check("/data-bank/places/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/places/"] - 1, files: {} })).toEqual([]);
    expect(tierFor("/data-bank/land/", "<p>x</p>")).toBe("tab");
    expect(TAB_BUDGETS["/data-bank/land/"]).toBe(13824);
    expect(check("/data-bank/land/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/land/"], files: {} })).toHaveLength(1);
    expect(check("/data-bank/land/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/land/"] - 1, files: {} })).toEqual([]);
    expect(tierFor("/data-bank/economy/", "<p>x</p>")).toBe("tab");
    expect(TAB_BUDGETS["/data-bank/economy/"]).toBe(14336);
    expect(check("/data-bank/economy/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/economy/"], files: {} })).toHaveLength(1);
    expect(check("/data-bank/economy/", "<p>x</p>", { total: TAB_BUDGETS["/data-bank/economy/"] - 1, files: {} })).toEqual([]);
    expect(check("/data-bank/people/", "<p>x</p>", { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    expect(check("/data-bank/people/", "<p>x</p>", { total: 100, files: { "/_astro/leaflet.x.js": 50 } })).toHaveLength(1);
    expect(check("/government/", '<nav class="tab-bar">', { total: TABBED_BUDGET_BYTES, files: {} })).toHaveLength(1);
    expect(check("/government/", '<nav class="tab-bar">', { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    expect(tierFor("/sources/", '<nav class="tab-bar">')).toBe("sources");
    expect(tierFor("/sources/", "<p>x</p>")).toBe("sources");
    expect(tierFor("/sources/", '<div data-chart="{}">')).toBe("chart");
    expect(tierFor("/government/", '<nav class="tab-bar">')).toBe("tabbed");
    expect(SOURCES_BUDGET_BYTES).toBe(12288); // owner approved 18 December 2026
    expect(check("/sources/", '<nav class="tab-bar">', { total: SOURCES_BUDGET_BYTES, files: {} })).toHaveLength(1);
    expect(check("/sources/", '<nav class="tab-bar">', { total: SOURCES_BUDGET_BYTES - 1, files: {} })).toEqual([]);
    expect(check("/sources/", '<nav class="tab-bar">', { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    expect(HOME_BUDGET_BYTES).toBe(10240);
    expect(check("/", "<p>x</p>", { total: HOME_BUDGET_BYTES, files: {} })).toHaveLength(1);
    expect(check("/", "<p>x</p>", { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    // The town tier is for the town list and the town pages, never for barangay pages.
    expect(tierFor("/towns/", "<p>x</p>")).toBe("town");
    expect(tierFor("/towns/diffun/", "<p>x</p>")).toBe("town");
    expect(tierFor("/towns/diffun/", '<div data-chart="{}">')).toBe("chart");
    expect(tierFor("/towns/diffun/andres-bonifacio/", "<p>x</p>")).toBe("ordinary");
    expect(TOWN_BUDGET_BYTES).toBeLessThanOrEqual(15 * 1024);
    expect(check("/towns/diffun/", "<p>x</p>", { total: TOWN_BUDGET_BYTES, files: {} })).toHaveLength(1);
    expect(check("/towns/diffun/", "<p>x</p>", { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    // The Atlas is far over the ordinary budget, so under the ordinary tier it would fail.
    expect(check("/other/", "<p>x</p>", atlas).length).toBeGreaterThan(0);
    expect(check("/other/", "<p>x</p>", { total: 100, files: { "/_astro/chart.x.js": 50 } })).toHaveLength(1);
    expect(check("/other/", "<p>x</p>", { total: 100, files: { "/_astro/leaflet.x.js": 50 } })).toHaveLength(1);
    expect(check("/other/", '<i data-chart="{}">', { total: 100, files: { "/_astro/chart.x.js": 50 } })).toEqual([]);
  });

  const withinBudget = async (file: string) => {
    const path = urlOf(file);
    const w = await measure(path);
    const html = readHtml(file);
    console.log(`${path}\t${w.total}\t${(w.total / 1024).toFixed(1)} KB (${tierFor(path, html)})`);
    expect(check(path, html, w), JSON.stringify(w.files)).toEqual([]);
  };

  for (const file of launchPages()) {
    it(`${urlOf(file)} stays within its budget`, () => withinBudget(file));
  }

  // The barangay pages differ only in their HTML, so the one with the most of it stands for all 132.
  it("the heaviest barangay page stays within the ordinary budget", async () => {
    const weight = (file: string) => gzipSync(readFileSync(file)).length;
    const heaviest = builtPages().filter(isBarangayPage).sort((a, b) => weight(b) - weight(a))[0];
    expect(tierFor(urlOf(heaviest), readHtml(heaviest))).toBe("ordinary");
    await withinBudget(heaviest);
  });
});

describe("the pages the browser checks visit", () => {
  const data = loadData("data");
  const barangays = data.places.filter((p) => p.type === "barangay");
  const visited = launchPages();

  it("are every page that is not a barangay page or a forwarding page, plus a few barangay pages", () => {
    expect(visited.filter((f) => !isBarangayPage(f))).toEqual(builtPages().filter((f) => !isBarangayPage(f) && !isForwardPage(f)));
    expect(builtPages().filter(isForwardPage).map((f) => urlOf(f))).toEqual(["/data-bank/economic/", "/data-bank/environmental/", "/data-bank/infrastructure/", "/data-bank/other/", "/data-bank/social/"]);
    expect(builtPages().filter(isBarangayPage)).toHaveLength(132);
  });

  it("include one barangay page per town and the longest name", () => {
    const urls = visited.filter(isBarangayPage).map((f) => urlOf(f));
    const longest = [...barangays].sort((a, b) => b.name.length - a.name.length)[0];
    expect(urls).toContain(`${barangayHref(longest)}/`);
    expect(new Set(urls.map((u) => u.split("/")[2])).size).toBe(6);
    expect([6, 7]).toContain(urls.length);
  });
});

// Home page photo budget (the first photo on /), separate from the 8 KB HTML/CSS/JS budget above (images never count towards that one).
// Every candidate of the hero srcset (all formats) is measured on disk from the build, not gzipped:
// photos are already compressed.
export const IMAGE_SMALLEST_MAX_BYTES = 80 * 1024;
export const IMAGE_LARGEST_MAX_BYTES = 200 * 1024;

function heroCandidates(): { url: string; bytes: number }[] {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const hero = html.match(/<picture[\s\S]*?<\/picture>/)?.[0] ?? "";
  const urls = new Set<string>();
  for (const m of hero.matchAll(/(?:srcset|src)="([^"]+)"/g))
    for (const part of m[1].split(",")) {
      const u = part.trim().split(/\s+/)[0];
      if (u.startsWith("/_astro/")) urls.add(u);
    }
  return [...urls].map((url) => ({ url, bytes: statSync(join(DIST, decodeURI(url.split("?")[0]))).size }));
}

describe("hero image budget (not gzipped, separate tier)", () => {
  it("can fail: finds the candidates and the limits are what the plan says", () => {
    const c = heroCandidates();
    expect(c.length).toBeGreaterThanOrEqual(4);
    expect(IMAGE_SMALLEST_MAX_BYTES).toBe(81920);
    expect(IMAGE_LARGEST_MAX_BYTES).toBe(204800);
  });
  it("the smallest candidate is within 80 KB and the largest within 200 KB", () => {
    const sizes = heroCandidates().map((c) => c.bytes);
    console.log("hero candidates (bytes)", JSON.stringify(heroCandidates()));
    expect(Math.min(...sizes)).toBeLessThanOrEqual(IMAGE_SMALLEST_MAX_BYTES);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(IMAGE_LARGEST_MAX_BYTES);
  });
  it("at a 320 px viewport the image the browser loads is within 80 KB", async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const loaded: Promise<{ url: string; bytes: number }>[] = [];
    page.on("response", (res) => {
      if ((res.headers()["content-type"] ?? "").startsWith("image/") && new URL(res.url()).pathname.startsWith("/_astro/"))
        loaded.push(res.body().then((b) => ({ url: new URL(res.url()).pathname, bytes: b.length })));
    });
    await page.goto(origin + "/", { waitUntil: "networkidle" });
    const got = await Promise.all(loaded);
    await context.close();
    console.log("loaded at 320px", JSON.stringify(got));
    expect(got.length).toBeGreaterThanOrEqual(1);
    for (const g of got) expect(g.bytes, g.url).toBeLessThanOrEqual(IMAGE_SMALLEST_MAX_BYTES);
  });
});
