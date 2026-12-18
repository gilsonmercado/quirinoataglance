import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";
import { buildNav, flatLinks } from "../src/lib/nav";
import { loadData } from "../src/lib/data";
import { leaderOf, loadLeaders, loadLeadersOrEmpty } from "../src/lib/officials";

const NOTE =
  "Elected 12 May 2025. Names come from early election results, not from a list of those proclaimed. Check with the provincial capitol or the town hall.";
const SUCCESSION =
  "Governor Dakila Cua died on 15 September 2026. Under the Local Government Code, Vice Governor Julius Caesar S. Vaquilar became governor, and Lilybeth H. Yogyog, the senior provincial board member, became vice governor. Their parties are those of the May 2025 early election results.";
const OTHERS =
  "The other leaders were elected on 12 May 2025; their names come from early election results, not from a list of those proclaimed. Check with the provincial capitol or the town hall.";
const page = (dist: string, path: string) =>
  new JSDOM(readFileSync(`${dist}/${path}/index.html`, "utf8")).window.document;
const text = (d: Document) => d.body.textContent!.replace(/\s+/g, " ");
const data = loadData("data");
const leaders = loadLeaders("data");
const towns = data.places.filter((p) => p.type === "municipality");
const shown = (l: { name: string; party: string } | undefined) => (l ? (l.party ? `${l.name} (${l.party})` : l.name) : "");

describe("loadLeadersOrEmpty", () => {
  it("returns no leaders when the file is missing", () => {
    expect(loadLeadersOrEmpty("tests/fixtures/valid")).toEqual([]);
    expect(loadLeadersOrEmpty("data")).toHaveLength(15);
  });
});

describe("/government/ (real data)", () => {
  const d = page("dist", "government");
  it("has the four h2 in order under one h1", () => {
    expect(d.querySelectorAll("h1")).toHaveLength(1);
    expect(d.querySelector("h1")?.textContent).toBe("Government");
    expect([...d.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([
      "Province",
      "Towns",
      "About these names",
      "Local government money",
    ]);
    expect(d.querySelector(".page-banner .intro")?.textContent).toBe("Who leads the province and its six towns.");
    expect(d.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Who leads Quirino province and its six towns, with sources.",
    );
  });
  it("province table lists the three offices with names from the data", () => {
    const t = d.querySelectorAll("table")[0];
    expect([...t.querySelectorAll("thead th")].map((h) => h.textContent!.trim())).toEqual(["Office", "Name", "Party"]);
    const rows = [...t.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent!.trim()));
    expect(rows).toEqual(
      [["Governor", "governor"], ["Vice governor", "vice-governor"], ["Representative", "representative"]].map(([o, k]) => {
        const l = leaderOf(leaders, "quirino", k)!;
        return [o, l.name, l.party];
      }),
    );
    expect(rows.map((r) => r[1])).toEqual(["Julius Caesar S. Vaquilar", "Lilybeth H. Yogyog", "Midy Cua"]);
  });
  it("towns table has six rows in town-name order with mayors from the data", () => {
    const t = d.querySelectorAll("table")[1];
    expect(t.hasAttribute("data-sortable")).toBe(true);
    expect([...t.querySelectorAll("thead th")].map((h) => h.textContent!.trim())).toEqual(["Town", "Mayor", "Vice mayor"]);
    const rows = [...t.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent!.trim()));
    const sorted = [...towns].sort((a, b) => a.name.localeCompare(b.name));
    expect(rows).toEqual(
      sorted.map((p) => [p.name, shown(leaderOf(leaders, p.id, "mayor")), shown(leaderOf(leaders, p.id, "vice-mayor"))]),
    );
    expect(rows).toHaveLength(6);
  });
  it("says who took office by succession, that the others were elected, and credits both sources", () => {
    const section = [...d.querySelectorAll("section")].find((s) => s.querySelector("h2")?.textContent === "About these names")!;
    const said = section.textContent!.replace(/\s+/g, " ");
    expect(said).toContain(SUCCESSION);
    expect(said).toContain(OTHERS);
    expect(said).not.toContain(NOTE);
    expect(said).not.toContain("Some names changed");
    const credits = [...section.querySelectorAll(".source-note")].map((c) => c.textContent!.replace(/\s+/g, " "));
    // One credit per source and date: the election results, then the change after the governor died.
    expect(credits).toHaveLength(2);
    const results = data.sources.find((s) => s.id === "rappler-2025-quirino")!;
    const change = data.sources.find((s) => s.id === "mb-2026-quirino-governor")!;
    const rc = credits.find((c) => c.includes(results.name))!;
    expect(rc).toContain("results of 15 May 2025");
    expect(rc).toContain(results.licence);
    const cc = credits.find((c) => c.includes(change.name))!;
    expect(cc).toContain("sworn in 17 September 2026");
    expect(cc).not.toContain("results of");
    expect(cc).toContain(change.licence);
    for (const c of credits) {
      expect(c).not.toContain("2025-05-15");
      expect(c).not.toContain("2026-09-17");
    }
    expect(leaders.filter((l) => l.as_of !== "2025-05-15").map((l) => l.office)).toEqual(["governor", "vice-governor"]);
  });
  it("shows the money of the provincial government and the income class, with sources, and links to the Economy tab", () => {
    const section = [...d.querySelectorAll("section")].find((s) => s.querySelector("h2")?.textContent === "Local government money")!;
    expect(section.querySelectorAll(".pending")).toHaveLength(0);
    const items = [...section.querySelectorAll("li")].map((li) => li.textContent!.replace(/\s+/g, " ").trim());
    expect(items).toHaveLength(3);
    expect(items[0]).toContain("Income of the provincial government: 2.2 billion pesos, fiscal year 2025, not checked by this site.");
    expect(items[1]).toContain("Spending of the provincial government: 1.4 billion pesos, fiscal year 2025, not checked by this site.");
    expect(items[2]).toContain("Income class: 3rd income class, as of the 4th quarter of 2023.");
    expect(items[2]).not.toContain("not checked");
    expect(items[0]).toContain("Source: scene.ph");
    expect(items[2]).toContain("Source: PSA");
    expect(section.querySelector('a[href="/data-bank/economy/"]')).not.toBeNull();
    // The Economy tab uses the same terms.
    const eco = page("dist", "data-bank/economy");
    const ecoText = eco.body.textContent!.replace(/\s+/g, " ");
    for (const t of ["Income of the provincial government", "Spending of the provincial government", "3rd income class"]) expect(ecoText).toContain(t);
  });
  it("never uses the letters 'official' in text, title or description", () => {
    expect(text(d)).not.toMatch(/official/i);
    expect(d.title).not.toMatch(/official/i);
    expect(d.querySelector('meta[name="description"]')?.getAttribute("content")).not.toMatch(/official/i);
  });
});

describe("town pages", () => {
  for (const t of towns) {
    it(`${t.name} shows its mayor, vice mayor and the note`, () => {
      const d = page("dist", `towns/${t.id}`);
      const h2s = [...d.querySelectorAll("h2")].map((h) => h.textContent);
      expect(h2s[h2s.length - 1]).toBe("Local government");
      const s = [...d.querySelectorAll("section")].find((x) => x.querySelector("h2")?.textContent === "Local government")!;
      const rows = [...s.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent!.trim()));
      const m = leaderOf(leaders, t.id, "mayor")!;
      const v = leaderOf(leaders, t.id, "vice-mayor")!;
      expect(rows).toEqual([["Mayor", m.name, m.party], ["Vice mayor", v.name, v.party]]);
      expect(s.textContent!.replace(/\s+/g, " ")).toContain(NOTE);
      expect(s.querySelectorAll(".source-note")).toHaveLength(1);
      expect(s.querySelector(".source-note")!.textContent).toContain("results of 15 May 2025");
      expect(s.textContent!.replace(/\s+/g, " ")).not.toContain(SUCCESSION);
      expect(s.textContent).not.toContain("died");
      expect(text(d)).not.toMatch(/official/i);
    });
  }
});

describe("menu", () => {
  it("links to the Government page, and the page exists", () => {
    const nav = buildNav(site.nav, data);
    expect(flatLinks(nav).find((l) => l.href === "/government")?.label).toBe("Leaders");
    expect(existsSync("dist/government/index.html")).toBe(true);
    expect(page("dist", "government").querySelector('header nav a[href="/government"]')).not.toBeNull();
    for (const l of flatLinks(nav)) expect(l.label + (site.name)).not.toMatch(/official/i);
  });
});

describe("Data Bank Government page", () => {
  it("links to the Government page", () => {
    expect(page("dist", "data-bank/institutional").querySelector('main a[href="/government"]')).not.toBeNull();
  });
});

describe("builds without leaders", () => {
  for (const [name, dist] of [["an empty officials file", "dist-pending"], ["no officials file", "dist-towns"]]) {
    it(`/government/ shows Data pending, not a crash, with ${name}`, () => {
      const d = page(dist, "government");
      expect(d.querySelectorAll("h2")).toHaveLength(4);
      expect(d.querySelectorAll("table")).toHaveLength(0);
      expect(d.querySelectorAll(".pending").length).toBeGreaterThanOrEqual(3);
    });
    it(`a town page shows Data pending for its leaders with ${name}`, () => {
      const d = page(dist, "towns/aglipay");
      const s = [...d.querySelectorAll("section")].find((x) => x.querySelector("h2")?.textContent === "Local government")!;
      expect(s.querySelector(".pending")).not.toBeNull();
      expect(s.querySelector("table")).toBeNull();
    });
  }
});
