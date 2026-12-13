import { statSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { DIST, builtPages, readHtml, urlOf } from "./helpers";

// Limits for every photo except the hero (the hero has its own tier in budget.test.ts). Not gzipped: photos are already compressed.
export const PHOTO_MAX_BYTES = 200 * 1024;
export const PHOTO_480_MAX_BYTES = 60 * 1024;

// Checks every <img> outside the hero: width, height, alt, loading="lazy", and the size of every file in its
// src and in the srcset of the img and its <source> siblings. `readSize` returns a site path's size in bytes.
export function checkPageImages(html: string, readSize: (sitePath: string) => number, eagerOk = false): string[] {
  const doc = new JSDOM(html).window.document;
  const errors: string[] = [];
  const imgs = [...doc.querySelectorAll("img")].filter((i) => !i.closest(".hero"));
  imgs.forEach((img, n) => {
    const name = `img ${n + 1} (${img.getAttribute("src") ?? "no src"})`;
    for (const a of ["width", "height"]) if (!img.getAttribute(a)) errors.push(`${name}: no ${a}`);
    if (!img.getAttribute("alt")?.trim()) errors.push(`${name}: alt is missing or empty`);
    if (img.getAttribute("loading") !== "lazy" && !(eagerOk && img.getAttribute("loading") === "eager")) errors.push(`${name}: loading is not "lazy"`);
    const scope = img.parentElement?.tagName === "PICTURE" ? img.parentElement : img;
    const sources = [img, ...scope.querySelectorAll("source")];
    const seen = new Set<string>();
    for (const el of sources) {
      const candidates = [el.getAttribute("src"), ...(el.getAttribute("srcset") ?? "").split(",")]
        .filter((c): c is string => !!c && c.trim() !== "")
        .map((c) => c.trim().split(/\s+/));
      for (const [url, descriptor] of candidates) {
        if (!url.startsWith("/_astro/") || seen.has(url)) continue;
        seen.add(url);
        const bytes = readSize(decodeURI(url.split("?")[0]));
        if (bytes > PHOTO_MAX_BYTES) errors.push(`${name}: ${url} is ${bytes} bytes (over ${PHOTO_MAX_BYTES})`);
        if (descriptor === "480w" && bytes > PHOTO_480_MAX_BYTES) errors.push(`${name}: 480w ${url} is ${bytes} bytes (over ${PHOTO_480_MAX_BYTES})`);
      }
    }
  });
  return errors;
}

const onDisk = (p: string) => statSync(join(DIST, p)).size;

describe("photo checker can fail", () => {
  const img = (attrs: string) =>
    `<picture><source type="image/webp" srcset="/_astro/a.webp 480w, /_astro/b.webp 960w"><img src="/_astro/a.jpg" ${attrs}></picture>`;
  const sizes: Record<string, number> = { "/_astro/a.webp": 50000, "/_astro/b.webp": 150000, "/_astro/a.jpg": 40000 };
  const read = (p: string) => sizes[p];
  const ok = `width="1600" height="900" alt="A river" loading="lazy"`;
  it("passes a good image and ignores the hero", () => {
    expect(checkPageImages(img(ok), read)).toEqual([]);
    expect(checkPageImages(`<div class="hero">${img("")}</div>`, read)).toEqual([]);
    expect(checkPageImages("<p>no images</p>", read)).toEqual([]);
  });
  it("allows eager only when told (the town page photo)", () => {
    const eager = img(`width="9" height="9" alt="a" loading="eager"`);
    expect(checkPageImages(eager, read).join()).toMatch(/loading/);
    expect(checkPageImages(eager, read, true)).toEqual([]);
  });
  it("fails on each rule", () => {
    expect(checkPageImages(img(`height="9" alt="a" loading="lazy"`), read).join()).toMatch(/no width/);
    expect(checkPageImages(img(`width="9" alt="a" loading="lazy"`), read).join()).toMatch(/no height/);
    expect(checkPageImages(img(`width="9" height="9" loading="lazy"`), read).join()).toMatch(/alt/);
    expect(checkPageImages(img(`width="9" height="9" alt="" loading="lazy"`), read).join()).toMatch(/alt/);
    expect(checkPageImages(img(`width="9" height="9" alt="a"`), read).join()).toMatch(/loading/);
    expect(checkPageImages(img(ok), (p) => (p === "/_astro/b.webp" ? 204801 : 1)).join()).toMatch(/b\.webp.*over 204800/);
    expect(checkPageImages(img(ok), (p) => (p === "/_astro/a.webp" ? 61441 : 1)).join()).toMatch(/480w.*a\.webp/);
  });
});

describe("photos on the built pages (the first photo on the home page and on town pages may load eagerly)", () => {
  it("are lazy, sized, described and light", () => {
    const problems: string[] = [];
    let found = 0;
    for (const file of builtPages()) {
      const html = readHtml(file);
      found += (html.match(/<img\b/g) ?? []).length;
      for (const e of checkPageImages(html, onDisk, /^\/(towns\/[^/]+\/)?$/.test(urlOf(file)))) problems.push(`${urlOf(file)} ${e}`);
    }
    console.log(`images on built pages (hero included): ${found}`);
    expect(problems).toEqual([]);
  });
});
