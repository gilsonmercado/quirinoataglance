import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { LAND, RAIN_MONTHS, TEMP_MONTHS } from "../src/config/shown";
import { formatValue, latest, loadData, provinceOf } from "../src/lib/data";

const page = (root: string, path: string) =>
  new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;
const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const data = loadData("data");
const place = provinceOf(data).id;
const doc = page("dist", "data-bank/environmental");
const text = squash(doc.body.textContent);
const tableOf = (caption: string) => {
  const t = [...doc.querySelectorAll("table")].find((t) => t.querySelector("caption")?.textContent === caption)!;
  expect(t, caption).toBeDefined();
  return [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
};

describe("Land and climate page (real data)", () => {
  it("has one h1 and ordered headings", () => {
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    expect([...doc.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual([
      "Key figures",
      "Rain and temperature through the year",
      "Height above sea level",
      "Know your hazards",
      "Not yet available",
    ]);
  });

  it("shows annual rainfall and mean temperature with source, and says they are estimates", () => {
    const figures = squash(doc.querySelector("#figures-heading")!.closest("section")!.textContent);
    expect(figures).toContain(formatValue(latest(data, place, LAND.rainfall)!.value, LAND.rainfall, data));
    expect(figures).toContain(formatValue(latest(data, place, LAND.temperature)!.value, LAND.temperature, data));
    expect(figures).toContain("Source:");
    expect(text).toContain("satellite-model estimate");
    expect(text).toContain("30 metre satellite elevation model");
    expect(text).toContain("simplified town boundaries");
  });

  it("has a monthly table of 12 rows with rain and temperature", () => {
    const rows = tableOf("Rain and temperature by month");
    expect(rows).toHaveLength(12);
    expect(rows[0][0]).toBe("January");
    expect(rows[11][0]).toBe("December");
    RAIN_MONTHS.forEach((id, i) => expect(rows[i][1]).toBe(String(latest(data, place, id)!.value.toLocaleString("en-US"))));
    TEMP_MONTHS.forEach((id, i) => expect(rows[i][2]).toBe(latest(data, place, id)!.value.toFixed(1)));
    expect(doc.querySelectorAll(".chart")).toHaveLength(1);
  });

  it("has an elevation table of six towns and the province", () => {
    const rows = tableOf("Lowest, average and highest height above sea level, by town");
    expect(rows.map((r) => r[0])).toEqual(["Aglipay", "Cabarroguis", "Diffun", "Maddela", "Nagtipunan", "Saguday", "Quirino"]);
    for (const r of rows) {
      const [lowest, average, highest] = r.slice(1).map((v) => Number(v.replace(/,/g, "")));
      expect(lowest).toBeLessThanOrEqual(average);
      expect(average).toBeLessThanOrEqual(highest);
    }
  });

  it("says Data pending for rainy days and rivers", () => {
    const section = doc.querySelector("#pending-heading")!.closest("section")!;
    expect([...section.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["Rainy days per year", "Number of main rivers"]);
    expect(section.querySelectorAll(".pending")).toHaveLength(2);
  });

  it("has a hazards box with two links and no rating words or figures", () => {
    const box = doc.querySelector(".hazards")!;
    const links = [...box.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(links).toHaveLength(2);
    expect(links[0]).toBe("https://noah.up.edu.ph/know-your-hazards");
    expect(links[1]).toMatch(/^https:\/\/[a-z0-9.]*mgb\.gov\.ph\//);
    expect(box.textContent).not.toMatch(/\b(High|Low|Moderate)\b/i);
    expect(box.textContent).not.toMatch(/\d/);
  });

  it("names the year once in each monthly source note", () => {
    const notes = [...doc.querySelectorAll(".chart-with-table .sources .source-note")].map((n) => squash(n.textContent));
    expect(notes).toHaveLength(2);
    for (const n of notes) {
      expect(n).toMatch(/Year: \d{4}\./);
      expect(n).not.toMatch(/(\d{4}), \1/);
    }
  });

  it("has no raw per-day figures", () => {
    expect(text).not.toMatch(/per day|PRECTOT|T2M|-999/i);
  });
});

describe("page wording", () => {
  it("no page text on the Land and climate page or a town page has the letters 'official'", () => {
    expect(doc.body.textContent).not.toMatch(/official/i);
    expect(page("dist", "towns/diffun").body.textContent).not.toMatch(/official/i);
  });
});

describe("town pages show their elevation", () => {
  for (const town of data.places.filter((p) => p.type === "municipality")) {
    it(town.name, () => {
      const d = page("dist", `towns/${town.id}`);
      const t = [...d.querySelectorAll("table")].find((t) => t.querySelector("caption")?.textContent === `Height above sea level in ${town.name}`)!;
      expect(t).toBeDefined();
      const rows = [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => squash(c.textContent)));
      const expected = ["elevation_lowest_m", "elevation_average_m", "elevation_highest_m"].map((id) =>
        latest(data, town.id, id)!.value.toLocaleString("en-US"),
      );
      expect(rows).toEqual([
        ["Lowest", expected[0]],
        ["Average", expected[1]],
        ["Highest", expected[2]],
      ]);
      expect(t.querySelector("tbody th")?.textContent).toBe("Lowest");
      expect(squash(d.body.textContent)).toContain("Source:");
    });
  }
});
