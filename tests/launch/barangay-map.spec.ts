import AxeBuilder from "@axe-core/playwright";
import { chromium, type Browser, type Page } from "playwright";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveDist } from "./helpers";
import { barangayHref, barangaysOf } from "../../src/lib/barangays";
import { loadData } from "../../src/lib/data";

const data = loadData("data");
const PATH = "/atlas/barangays/";
const ERROR = "The map could not be loaded. The tables below have the same figures.";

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

type Options = { width?: number; js?: boolean; touch?: boolean; block?: RegExp };

async function open(query = "", { width = 1280, js = true, touch = false, block }: Options = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: js, hasTouch: touch });
  const page = await context.newPage();
  const geo: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".geojson")) geo.push(new URL(r.url()).pathname);
  });
  if (block) await page.route(block, (r) => r.abort());
  await page.goto(origin + PATH + query, { waitUntil: "networkidle" });
  return { page, geo, close: () => context.close() };
}

const shapes = (page: Page) => page.locator("#barangay-map path.atlas-polygon");
const shapeNames = async (page: Page) =>
  (await shapes(page).evaluateAll((ps) => ps.map((p) => p.getAttribute("aria-label")!))).sort();
const namesOf = (town: string) => barangaysOf(data, town).map((b) => b.name).sort();
const figure = (id: string, indicator: string) =>
  data.observations.find((o) => o.place === id && o.indicator === indicator && o.year === 2024)!.value!.toLocaleString("en-US");

// A point of the screen that really belongs to the shape: the middle of a concave shape can be another's.
async function pointIn(page: Page, name: string) {
  await page.locator("#barangay-map").scrollIntoViewIfNeeded();
  const point = await page.evaluate((label) => {
    const path = [...document.querySelectorAll("#barangay-map path")].find((p) => p.getAttribute("aria-label") === label)!;
    const box = path.getBoundingClientRect();
    for (let i = 1; i < 20; i++) {
      for (let j = 1; j < 20; j++) {
        const x = box.left + (box.width * i) / 20;
        const y = box.top + (box.height * j) / 20;
        if (document.elementFromPoint(x, y) === path) return { x, y };
      }
    }
    return null;
  }, name);
  expect(point, name).not.toBeNull();
  return point!;
}

const shownLabels = (page: Page) =>
  page.$$eval("#barangay-map .barangay-label span", (spans) =>
    spans
      .filter((s) => getComputedStyle(s).visibility !== "hidden")
      .map((s) => {
        const { left, right, top, bottom } = s.getBoundingClientRect();
        return { name: s.textContent!, left, right, top, bottom };
      }),
  );

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

describe("barangay map", () => {
  it("draws the first town by default, with a legend of five steps, and fetches only its file", async () => {
    const { page, geo, close } = await open();
    try {
      await shapes(page).first().waitFor();
      expect(await page.locator("#barangay-town").inputValue()).toBe("aglipay");
      expect(await shapes(page).count()).toBe(25);
      expect(await shapeNames(page)).toEqual(namesOf("aglipay"));
      expect(geo).toEqual(["/geo/barangays/aglipay.geojson"]);
      // Five population steps and the Data pending entry.
      expect(await page.locator("#barangay-legend li").count()).toBe(6);
      const fills = await shapes(page).evaluateAll((ps) => new Set(ps.map((p) => p.getAttribute("fill"))).size);
      expect(fills).toBeGreaterThan(1);
    } finally {
      await close();
    }
  });

  it("an unknown town in the address selects the first town", async () => {
    const { page, geo, close } = await open("?town=nowhere");
    try {
      await shapes(page).first().waitFor();
      expect(await page.locator("#barangay-town").inputValue()).toBe("aglipay");
      expect(geo).toEqual(["/geo/barangays/aglipay.geojson"]);
    } finally {
      await close();
    }
  });

  it("?town=diffun draws its 33 barangays and fetches only diffun.geojson", async () => {
    const { page, geo, close } = await open("?town=diffun");
    try {
      await shapes(page).first().waitFor();
      expect(await page.locator("#barangay-town").inputValue()).toBe("diffun");
      expect(await shapes(page).count()).toBe(33);
      expect(geo).toEqual(["/geo/barangays/diffun.geojson"]);
    } finally {
      await close();
    }
  });

  it("changing the select redraws and clears the chosen barangay", async () => {
    const { page, geo, close } = await open();
    try {
      await shapes(page).first().waitFor();
      const at = await pointIn(page, barangaysOf(data, "aglipay")[0].name);
      await page.mouse.click(at.x, at.y);
      await page.locator("#barangay-info a").waitFor();
      await page.selectOption("#barangay-town", "saguday");
      await page.waitForFunction(() => document.querySelectorAll("#barangay-map path.atlas-polygon").length === 9);
      expect(await shapeNames(page)).toEqual(namesOf("saguday"));
      expect(await page.locator("#barangay-map .barangay-label").count()).toBe(9);
      expect(await page.locator("#barangay-info a").count()).toBe(0);
      expect(geo).toEqual(["/geo/barangays/aglipay.geojson", "/geo/barangays/saguday.geojson"]);
    } finally {
      await close();
    }
  });

  for (const width of [320, 1280]) {
    it(`tapping a shape at ${width}px shows its name, figures and page link`, async () => {
      const { page, close } = await open("?town=maddela", { width, touch: true });
      try {
        await shapes(page).first().waitFor();
        // The largest, so a finger can hit them at 320 px.
        const areas = await shapes(page).evaluateAll((ps) =>
          ps
            .map((p) => {
              const b = p.getBoundingClientRect();
              return { name: p.getAttribute("aria-label")!, area: b.width * b.height };
            })
            .sort((a, b) => b.area - a.area),
        );
        for (const { name } of areas.slice(0, 3)) {
          const b = barangaysOf(data, "maddela").find((x) => x.name === name)!;
          const at = await pointIn(page, name);
          await page.touchscreen.tap(at.x, at.y);
          const info = page.locator("#barangay-info");
          await info.locator(`a[href="${barangayHref(b)}"]`).waitFor();
          expect((await info.locator("a").textContent())!.trim()).toBe("Open barangay page");
          const shown = (await info.textContent())!;
          expect(shown).toContain(name);
          expect(shown).toContain(`Population (2024): ${figure(b.id, "population")}`);
          expect(shown).toContain(`Households (2024): ${figure(b.id, "households")}`);
          expect(await page.locator(".leaflet-tooltip").last().textContent()).toBe(name);
        }
        expect(await fits(page)).toBe(true);
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      } finally {
        await close();
      }
    });

    it(`name labels never overlap on a crowded town at ${width}px, also after zooming`, async () => {
      const { page, close } = await open("?town=maddela", { width });
      try {
        await shapes(page).first().waitFor();
        expect(await page.locator("#barangay-map .barangay-label").count()).toBe(32);
        const check = async () => {
          const labels = await shownLabels(page);
          expect(labels.length).toBeGreaterThan(0);
          const hits = labels.flatMap((a, i) =>
            labels
              .slice(i + 1)
              .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
              .map((b) => `${a.name} / ${b.name}`),
          );
          expect(hits).toEqual([]);
        };
        await check();
        await page.locator(".leaflet-control-zoom-in").click();
        await page.waitForTimeout(600);
        await check();
      } finally {
        await close();
      }
    });
  }

  it("shapes are named but not focusable", async () => {
    const { page, close } = await open();
    try {
      await shapes(page).first().waitFor();
      expect(await shapes(page).evaluateAll((ps) => ps.filter((p) => p.hasAttribute("tabindex")).length)).toBe(0);
      expect(await shapes(page).evaluateAll((ps) => ps.every((p) => p.getAttribute("role") === "img"))).toBe(true);
    } finally {
      await close();
    }
  });

  it("with the boundary file blocked, shows the error text and every table", async () => {
    const { page, close } = await open("", { block: /\.geojson$/ });
    try {
      await page.locator("#barangay-error").waitFor();
      expect((await page.locator("#barangay-error").textContent())!.trim()).toBe(ERROR);
      expect(await page.locator("#barangay-map").isVisible()).toBe(false);
      expect(await page.locator("#barangay-legend").isVisible()).toBe(false);
      expect(await page.locator("main table:visible").count()).toBe(6);
    } finally {
      await close();
    }
  });

  it("a town that failed to load does not stop another from drawing", async () => {
    const { page, close } = await open("", { block: /aglipay\.geojson$/ });
    try {
      await page.locator("#barangay-error").waitFor();
      await page.selectOption("#barangay-town", "saguday");
      await shapes(page).first().waitFor();
      expect(await shapes(page).count()).toBe(9);
      expect(await page.locator("#barangay-error").isVisible()).toBe(false);
    } finally {
      await close();
    }
  });

  it("without JavaScript, shows the tables and no select or map", async () => {
    const { page, close } = await open("?town=diffun", { js: false, width: 320 });
    try {
      expect(await page.locator("main table:visible").count()).toBe(6);
      expect(await page.locator("#barangay-town").isVisible()).toBe(false);
      expect(await page.locator("#barangay-map").isVisible()).toBe(false);
      expect(await fits(page)).toBe(true);
    } finally {
      await close();
    }
  });
});
