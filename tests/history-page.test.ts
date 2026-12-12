import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadData } from "../src/lib/data";
import { loadHistory } from "../src/lib/history";

const page = (path: string) => new JSDOM(readFileSync(`dist/${path}/index.html`, "utf8")).window.document;
const data = loadData("data");
const entries = loadHistory("data");
const usedIds = [...new Set(entries.map((e) => e.source))];

describe("/history/", () => {
  const d = page("history");
  it("has one h1 and the three h2 in order", () => {
    expect(d.querySelectorAll("h1")).toHaveLength(1);
    expect(d.querySelector("h1")?.textContent).toBe("History and culture");
    expect([...d.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([
      "How Quirino became a province",
      "Celebrations and culture",
      "Sources for this page",
    ]);
  });
  it("lists the four events in date order, dates written out, each with a linked source", () => {
    const items = [...d.querySelectorAll("main section:nth-of-type(1) ol > li")];
    expect(items).toHaveLength(4);
    expect(items.map((li) => li.querySelector("time")!.textContent)).toEqual([
      "18 June 1966",
      "21 June 1969",
      "10 September 1971",
      "25 February 1983",
    ]);
    for (const li of items) expect(li.querySelector("a[href^='https://lawphil.net/']")).not.toBeNull();
  });
  it("lists the three culture entries with dates as written and a linked reporter", () => {
    const items = [...d.querySelectorAll("main section:nth-of-type(2) ul > li")];
    expect(items).toHaveLength(3);
    for (const e of entries.filter((x) => x.kind === "culture")) {
      const li = items.find((i) => i.querySelector("h3")?.textContent === e.title)!;
      expect(li.textContent).toContain(e.date);
      const src = data.sources.find((s) => s.id === e.source)!;
      expect(li.querySelector(`a[href="${src.url}"]`)).not.toBeNull();
    }
    expect(d.querySelector("main")!.textContent).toContain("news reports and may have changed since");
  });
  it("lists every source history.csv uses, linked, with its licence", () => {
    const lis = [...d.querySelectorAll("#history-sources-heading ~ ul > li")];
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
});

describe("/sources/ and history sources", () => {
  const d = page("sources");
  it("does not list a history-only source and points to /history/", () => {
    for (const id of usedIds) expect(d.getElementById(id), id).toBeNull();
    expect(d.querySelector('main a[href="/history"]')).not.toBeNull();
  });
});
