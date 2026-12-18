import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { chromium } from "playwright";
import { describe, expect, it } from "vitest";
import { DIST, builtPages, readHtml, serveDist, urlOf } from "./helpers";

const EXTERNAL = /^([a-z][a-z0-9+.-]*:|\/\/)/i; // http:, https:, mailto:, tel:, data:, javascript:

// Map a site path to the file that would be served, or null.
function fileFor(path: string): string | null {
  const clean = decodeURIComponent(path);
  const candidates = clean.endsWith("/")
    ? [join(DIST, clean, "index.html")]
    : [join(DIST, clean), join(DIST, clean, "index.html"), join(DIST, `${clean}.html`)];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

function hasId(file: string, id: string): boolean {
  if (!file.endsWith(".html")) return false;
  const doc = new JSDOM(readFileSync(file, "utf8")).window.document;
  return [...doc.querySelectorAll("[id], a[name]")].some((e) => e.id === id || e.getAttribute("name") === id);
}

export function findBrokenLinks(pages: string[] = builtPages()): string[] {
  const broken: string[] = [];
  for (const page of pages) {
    const pageUrl = urlOf(page);
    const doc = new JSDOM(readHtml(page)).window.document;
    for (const el of doc.querySelectorAll("[href], [src]")) {
      const ref = (el.getAttribute("href") ?? el.getAttribute("src") ?? "").trim();
      if (ref === "") {
        broken.push(`${pageUrl}: empty ${el.tagName.toLowerCase()} reference`);
        continue;
      }
      if (EXTERNAL.test(ref)) continue;
      const [beforeHash, hash = ""] = ref.split("#");
      const pathPart = beforeHash.split("?")[0];
      const resolved = pathPart === "" ? pageUrl : new URL(pathPart, `http://x${pageUrl}`).pathname;
      const target = fileFor(resolved);
      if (!target) {
        broken.push(`${pageUrl}: ${ref} -> no file`);
      } else if (hash !== "" && !hasId(target, decodeURIComponent(hash))) {
        broken.push(`${pageUrl}: ${ref} -> no element with id "${hash}"`);
      }
    }
  }
  return broken;
}

describe("internal links", () => {
  it("finds the built pages", () => {
    expect(builtPages().length).toBeGreaterThan(15);
  });

  it("every internal href and src resolves to a file, and every #anchor to an id", () => {
    expect(findBrokenLinks()).toEqual([]);
  });

  it("can fail: reports a missing file, a missing anchor and a bad same-page anchor", () => {
    const dir = join(DIST, "__bad-fixture");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "index.html");
    writeFileSync(
      file,
      '<a href="/nope/">a</a><a href="/glossary#no-such-id">b</a><a href="#missing">c</a><a href="/glossary">ok</a>',
    );
    try {
      const broken = findBrokenLinks([file]);
      expect(broken).toHaveLength(3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// Old links to the People and Other figures pages land on the People tab (Review Focus 3).
describe("old addresses", () => {
  it.each(["/data-bank/social/", "/data-bank/social", "/data-bank/other/", "/data-bank/other"])("%s ends on /data-bank/people/", async (path) => {
    const { server, origin } = await serveDist();
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin + path);
      await page.waitForURL(`${origin}/data-bank/people/`);
      expect(await page.locator("h1").textContent()).toBe("People");
    } finally {
      await browser.close();
      server.close();
    }
  });
});

// Old links to Public places land on the Places tab (Review Focus 3).
describe("old Public places address", () => {
  it.each(["/data-bank/infrastructure/", "/data-bank/infrastructure"])("%s ends on /data-bank/places/", async (path) => {
    const { server, origin } = await serveDist();
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin + path);
      await page.waitForURL(`${origin}/data-bank/places/`);
      expect(await page.locator("h1").textContent()).toBe("Places");
    } finally {
      await browser.close();
      server.close();
    }
  });
});

// Old links to Land and climate land on the Land tab (Review Focus 3).
describe("old Land and climate address", () => {
  it.each(["/data-bank/environmental/", "/data-bank/environmental"])("%s ends on /data-bank/land/", async (path) => {
    const { server, origin } = await serveDist();
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin + path);
      await page.waitForURL(`${origin}/data-bank/land/`);
      expect(await page.locator("h1").textContent()).toBe("Land");
    } finally {
      await browser.close();
      server.close();
    }
  });
});

// Old links to Economy land on the Economy tab (Review Focus 3).
describe("old Economy address", () => {
  it.each(["/data-bank/economic/", "/data-bank/economic"])("%s ends on /data-bank/economy/", async (path) => {
    const { server, origin } = await serveDist();
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin + path);
      await page.waitForURL(`${origin}/data-bank/economy/`);
      expect(await page.locator("h1").textContent()).toBe("Economy");
    } finally {
      await browser.close();
      server.close();
    }
  });
});
