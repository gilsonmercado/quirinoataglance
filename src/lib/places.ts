// Figures for the Places tab: the six towns and the barangays, worked out from the dataset.
import { CENSUS_DATES } from "../config/census";
import { annualGrowth } from "./census";
import { barangayHref } from "./barangays";
import type { Dataset } from "./data";

const NEW_YEAR = 2024;
const OLD_YEAR = 2020;

// The count of people in one census year, or null when there is none (a blank value is no count).
export function countIn(ds: Dataset, place: string, indicator: string, year: number): number | null {
  const o = ds.observations.find((x) => x.place === place && x.indicator === indicator && x.year === year && x.value !== null);
  return o ? (o.value as number) : null;
}

// Growth each year between the 2020 and 2024 counts; null unless both counts exist and the rate can be worked out.
function growthOf(ds: Dataset, place: string): number | null {
  const p0 = countIn(ds, place, "population", OLD_YEAR);
  const p1 = countIn(ds, place, "population", NEW_YEAR);
  if (p0 === null || p1 === null) return null;
  const g = annualGrowth(p0, CENSUS_DATES[OLD_YEAR], p1, CENSUS_DATES[NEW_YEAR]);
  return Number.isFinite(g) ? g : null;
}

export type TownRow = { id: string; name: string; people: number | null; share: number | null; growth: number | null; area: number | null; density: number | null };

// The towns, the one with the most people first (towns without a count last). A share is given only when every
// town has a count, so the shares add up to 100.
export function townRows(ds: Dataset): TownRow[] {
  const towns = ds.places.filter((p) => p.type === "municipality");
  const people = towns.map((t) => countIn(ds, t.id, "population", NEW_YEAR));
  const total = people.every((p) => p !== null) ? people.reduce((s, p) => s + (p as number), 0) : 0;
  const rows = towns.map((t, i) => {
    const area = ds.observations
      .filter((o) => o.place === t.id && o.indicator === "land_area_km2" && o.value !== null)
      .sort((a, b) => b.year - a.year)[0];
    return {
      id: t.id,
      name: t.name,
      people: people[i],
      share: total > 0 && people[i] !== null ? ((people[i] as number) / total) * 100 : null,
      growth: growthOf(ds, t.id),
      area: area ? (area.value as number) : null,
      density: countIn(ds, t.id, "density_per_km2", NEW_YEAR),
    };
  });
  return rows.sort((a, b) => (b.people ?? -1) - (a.people ?? -1));
}

export type BarangayRank = { id: string; name: string; town: string; value: number; href: string };

// The n barangays with the most people (2024) or the fastest growth a year (2020 to 2024). A barangay with no 2020
// count (renamed, split or merged since) is left out of the growth ranking, never compared with another one.
export function barangayRanks(ds: Dataset, by: "people" | "growth", n = 10): BarangayRank[] {
  const townName = new Map(ds.places.filter((p) => p.type === "municipality").map((t) => [t.id, t.name]));
  return ds.places
    .filter((p) => p.type === "barangay")
    .map((p) => ({
      id: p.id,
      name: p.name,
      town: townName.get(p.parent ?? "") ?? "",
      value: by === "people" ? countIn(ds, p.id, "population", NEW_YEAR) : growthOf(ds, p.id),
      href: barangayHref(p),
    }))
    .filter((r): r is BarangayRank => r.value !== null)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, n);
}
