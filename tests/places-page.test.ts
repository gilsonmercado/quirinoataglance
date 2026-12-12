import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { loadStories } from "../src/lib/stories";

const page = (path: string) => new JSDOM(readFileSync(`dist/${path}/index.html`, "utf8")).window.document;
const data = loadData("data");
const stories = loadStories("data");
const usedIds = [...new Set(stories.map((s) => s.source))];

describe("/places/", () => {
  const d = page("places");
  it("has one h1 and the two h2 in order", () => {
    expect(d.querySelectorAll("h1")).toHaveLength(1);
    expect(d.querySelector("h1")?.textContent).toBe("Featured places");
    expect([...d.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["Places", "Sources for this page"]);
  });
  it("has a card per story, each with a photo (alt and credit), title, text and a linked source", () => {
    const cards = [...d.querySelectorAll("ul.entries > li")];
    expect(cards.length).toBeGreaterThanOrEqual(3);
    expect(cards.length).toBeLessThanOrEqual(5);
    expect(cards).toHaveLength(stories.length);
    for (const s of stories) {
      const li = d.getElementById(s.id)!;
      const img = data.images.find((i) => i.id === s.image)!;
      expect(li.querySelector("h3")?.textContent).toBe(s.title);
      expect(li.textContent).toContain(s.text);
      expect(li.querySelector("img")?.getAttribute("alt")).toBe(img.alt);
      expect(img.alt.trim()).not.toBe("");
      expect(li.querySelector(".photo-credit")?.textContent).toContain(img.author);
      expect(li.querySelector(`.photo-credit a[href="${img.licence_url}"]`)).not.toBeNull();
      expect(li.querySelector(`a[href="${s.source_url}"]`)?.textContent).toBe(
        data.sources.find((x) => x.id === s.source)!.short_name,
      );
    }
  });
  it("says the stories are short summaries and links to the town pages", () => {
    expect(d.querySelector("main")!.textContent).toContain("short summaries of the sources");
    expect(d.querySelector('main a[href="/towns/cabarroguis"]')).not.toBeNull();
  });
  it("lists every source stories.csv uses, linked, with its licence", () => {
    const lis = [...d.querySelectorAll("#places-sources-heading ~ ul > li")];
    expect(lis).toHaveLength(usedIds.length);
    for (const id of usedIds) {
      const s = data.sources.find((x) => x.id === id)!;
      const li = d.getElementById(id)!;
      expect(li.querySelector(`a[href="${s.url}"]`)?.textContent).toBe(s.name);
      expect(li.textContent).toContain(s.licence);
    }
  });
  it("never says official", () => {
    expect(d.body.textContent!.toLowerCase()).not.toContain("official");
  });
  it("is in the About menu", () => {
    expect(d.querySelector('header a[href="/places"]')?.textContent).toBe("Featured places");
  });
});

describe("/sources/ and story sources", () => {
  const d = page("sources");
  it("does not list a story-only source or a featured place photo credit, and points to /places/", () => {
    for (const id of usedIds) expect(d.getElementById(id), id).toBeNull();
    for (const s of stories) expect(d.getElementById(`photo-${s.image}`), s.image).toBeNull();
    expect(d.querySelector('main a[href="/places"]')).not.toBeNull();
  });
});
