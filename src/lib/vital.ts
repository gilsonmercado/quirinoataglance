import { VITAL } from "../config/shown";
import { latest, provinceOf, series, type Dataset } from "./data";

// The four births and deaths figures, in the order the Births and deaths section shows them.
export const VITAL_FIGURES = [VITAL.births, VITAL.deaths, VITAL.infant, VITAL.maternal];

// The town table shows one year: the newest that any town has a births or deaths figure for.
export function vitalTownYear(ds: Dataset): number | null {
  const years = ds.places
    .filter((p) => p.type === "municipality")
    .flatMap((t) => VITAL_FIGURES.flatMap((id) => series(ds, t.id, id).filter((p) => p.value !== null).map((p) => p.year)));
  return years.length ? Math.max(...years) : null;
}

type Point = { year: number; value: number | null; source: string; licence: string };

// The points each block of the section shows, so a page can number their sources before the section renders:
// each key figure, the yearly table (births and deaths of the province) and the town table.
export function vitalPoints(ds: Dataset): { figures: (Point | null)[]; yearly: Point[]; towns: Point[] } {
  const place = provinceOf(ds).id;
  const townYear = vitalTownYear(ds);
  return {
    figures: VITAL_FIGURES.map((id) => latest(ds, place, id)),
    yearly: [VITAL.births, VITAL.deaths].flatMap((id) => series(ds, place, id).filter((p) => p.value !== null)),
    towns:
      townYear === null
        ? []
        : ds.places
            .filter((p) => p.type === "municipality")
            .flatMap((t) => VITAL_FIGURES.flatMap((id) => series(ds, t.id, id).filter((p) => p.year === townYear && p.value !== null))),
  };
}
