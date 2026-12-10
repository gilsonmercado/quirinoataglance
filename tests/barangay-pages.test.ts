import { existsSync, readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { barangaySlug, barangaysOf, shareOfTown } from "../src/lib/barangays";
import { loadData, shortLicence } from "../src/lib/data";

const data = loadData("data");
const towns = data.places.filter((p) => p.type === "municipality");
const nameOf = (id: string) => data.places.find((p) => p.id === id)!.name;
const all = towns.flatMap((t) => barangaysOf(data, t.id));
const fileOf = (town: string, slug: string) => `dist/towns/${town}/${slug}/index.html`;
const page = (town: string, slug: string) => new JSDOM(readFileSync(fileOf(town, slug), "utf8")).window.document;
const text = (e: Element) => e.textContent!.replace(/\s+/g, " ").trim();

describe("barangay pages (built from the real data)", () => {
  it("builds one page for each of the 132 barangays and no other", () => {
    const built = towns.flatMap((t) =>
      readdirSync(`dist/towns/${t.id}`, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(fileOf(t.id, d.name)))
        .map((d) => `${t.id}/${d.name}`),
    );
    expect(built.sort()).toEqual(all.map((b) => `${b.parent}/${barangaySlug(b)}`).sort());
    expect(built).toHaveLength(132);
  });

  it("keeps two barangays with the same name apart: figures, crumbs and search title", () => {
    for (const [town, people, households] of [
      ["aglipay", "639", "152"],
      ["diffun", "1,424", "356"],
    ]) {
      const d = page(town, "san-antonio");
      expect(text(d.querySelector("h1")!)).toBe("San Antonio");
      expect(text(d.querySelector(".page-banner .intro")!)).toBe(`A barangay of ${nameOf(town)}, Quirino.`);
      const values = [...d.querySelectorAll(".key-figure .value")].map(text);
      expect(values).toEqual([people, households]);
      expect(
        [...d.querySelectorAll('.page-banner nav[aria-label="Breadcrumb"] a')].map((a) => [text(a), a.getAttribute("href")]),
      ).toEqual([
        ["All towns", "/towns"],
        [nameOf(town), `/towns/${town}`],
      ]);
      const meta = d.querySelector('[data-pagefind-meta="title[data-title]"]')!;
      expect(meta.getAttribute("data-title")).toBe(`San Antonio, ${nameOf(town)}`);
      expect(meta.closest("[data-pagefind-body]")).not.toBeNull();
    }
  });

  it("the search index holds both search titles", () => {
    // A Pagefind fragment is gzip text: a short marker, then the page's JSON.
    const titles = readdirSync("dist/pagefind/fragment").map((f) => {
      const raw = gunzipSync(readFileSync(`dist/pagefind/fragment/${f}`)).toString("utf8");
      return JSON.parse(raw.slice(raw.indexOf("{"))).meta.title;
    });
    expect(titles).toContain("San Antonio, Aglipay");
    expect(titles).toContain("San Antonio, Diffun");
  });

  it("every page has the banner, both figures with their credits, the drawing and the sibling links", () => {
    const census = data.sources.find((s) => s.id === "psa-openstat-popcen-2024")!;
    const boundary = data.sources.find((s) => s.id === "ocha-cod-ab-phl")!;
    const scripts = (d: Document) => [...d.querySelectorAll("script")].map((s) => s.outerHTML);
    const baseScripts = scripts(new JSDOM(readFileSync("dist/about/index.html", "utf8")).window.document);

    for (const b of all) {
      const town = b.parent!;
      const d = page(town, barangaySlug(b));
      expect(d.querySelectorAll("h1"), b.id).toHaveLength(1);
      expect(text(d.querySelector(".page-banner h1")!), b.id).toBe(b.name);
      expect(d.title, b.id).toContain(`${b.name}, ${nameOf(town)}`);

      expect([...d.querySelectorAll("main h2")].map(text), b.id).toEqual([
        "Key figures",
        "Where it is",
        `Other barangays in ${nameOf(town)}`,
      ]);

      const figures = [...d.querySelectorAll(".figures .key-figure")];
      expect(figures.map((f) => text(f.querySelector(".label")!)), b.id).toEqual(["People living here", "Households"]);
      for (const f of figures) {
        const note = f.querySelector(".source-note")!;
        expect(note.querySelector(`a[href="/sources#${census.id}"]`), b.id).not.toBeNull();
        expect(text(note), b.id).toContain("2024");
        expect(text(note), b.id).toContain(`Licence: ${shortLicence(census.licence)}`);
      }

      const share = shareOfTown(data, b)!;
      expect(text(d.querySelector("main")!), b.id).toContain(
        `${share.percent.toFixed(1)}% of ${nameOf(town)}'s population in ${share.year} (worked out by this site from the census figures).`,
      );

      const svg = d.querySelector('svg[role="img"]')!;
      expect(svg.getAttribute("aria-label"), b.id).toBe(`Map of ${nameOf(town)} with ${b.name} highlighted`);
      const where = svg.closest("section")!;
      const credit = where.querySelector(".source-note")!;
      expect(credit.querySelector(`a[href="/sources#${boundary.id}"]`), b.id).not.toBeNull();
      expect(text(credit), b.id).toContain("2025");
      expect(text(credit), b.id).toContain(`Licence: ${boundary.licence}`);
      expect(text(where), b.id).toContain("Boundaries are a guide, not legal boundaries; shapes are simplified.");

      const others = [...d.querySelector("main > section:last-of-type")!.querySelectorAll("a")];
      expect(others.map((a) => a.getAttribute("href")), b.id).toEqual(
        barangaysOf(data, town)
          .filter((o) => o.id !== b.id)
          .map((o) => `/towns/${town}/${barangaySlug(o)}`),
      );
      // Neighbours' names must not make this page match a search for them.
      expect(others[0].closest("[data-pagefind-ignore]"), b.id).not.toBeNull();

      expect(scripts(d), b.id).toEqual(baseScripts);
    }
  }, 60_000);

  it("marks a shape too small to see with a circle, and no large one", () => {
    const circles = all.filter((b) => page(b.parent!, barangaySlug(b)).querySelector('svg[role="img"] circle'));
    expect(circles.length).toBeGreaterThan(0);
    expect(circles.length).toBeLessThan(66);
    expect(circles.some((b) => b.parent === "maddela")).toBe(true);
  }, 60_000);
});
