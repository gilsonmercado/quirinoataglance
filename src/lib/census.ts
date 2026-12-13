import { CENSUS_DATES } from "../config/census";
import { series, type Dataset } from "./data";

const DAY_MS = 86_400_000;

// Growth a year between two counts, in percent: PSA's exponential rate, r = ln(p1 / p0) / t × 100, where t is
// the time between the two census dates in years (days / 365.25). NaN when it cannot be worked out.
export function annualGrowth(p0: number, d0: string, p1: number, d1: string): number {
  const t = (Date.parse(d1) - Date.parse(d0)) / DAY_MS / 365.25;
  if (!(p0 > 0) || !(p1 > 0) || !(t > 0)) return Number.NaN;
  return (Math.log(p1 / p0) / t) * 100;
}

// At most `n` of the given years (ascending) to label a chart axis: the first, the last and years about evenly
// between, none closer to its neighbour than a fifth of the span, so labels do not collide on a phone.
export function tickYears(years: number[], n = 5): number[] {
  if (years.length <= 2) return [...years];
  const first = years[0];
  const last = years.at(-1)!;
  const span = last - first;
  const out = [first];
  for (let k = 1; k < n - 1; k++) {
    const target = first + (k * span) / (n - 1);
    const y = years.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    if (y - out.at(-1)! >= span / 5 && last - y >= span / 5) out.push(y);
  }
  out.push(last);
  return out;
}

export type CensusRow = {
  year: number;
  date: string;
  population: number;
  growth: number | null;
  households: number | null;
  perHousehold: number | null;
  // Before 2000 the count covers the area as the province was then.
  asThen: boolean;
};

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

// Quirino became a province in 1971; earlier counts cover other areas, so growth is given only between counts
// from this census year on.
export const FIRST_COMPARABLE_CENSUS = 1975;

// One row per census year (CENSUS_DATES) with a population, newest first. Growth is since the census before,
// two decimals, and null when that census is before FIRST_COMPARABLE_CENSUS. People per household is PSA's average where published, otherwise people in households divided
// by households, one decimal.
export function censusRows(ds: Dataset, place: string): CensusRow[] {
  const valueAt = (indicator: string, year: number) => series(ds, place, indicator).find((p) => p.year === year)?.value ?? null;
  const counts = series(ds, place, "population").filter((p) => p.value !== null && CENSUS_DATES[p.year]);
  const rows = counts.map((p, i) => {
    const before = counts[i - 1];
    const g = before && before.year >= FIRST_COMPARABLE_CENSUS ? annualGrowth(before.value!, CENSUS_DATES[before.year], p.value!, CENSUS_DATES[p.year]) : Number.NaN;
    const households = valueAt("households", p.year);
    const inHouseholds = valueAt("household_population", p.year);
    const published = valueAt("persons_per_household", p.year);
    const perHousehold = published ?? (households && inHouseholds ? round(inHouseholds / households, 1) : null);
    return {
      year: p.year,
      date: CENSUS_DATES[p.year],
      population: p.value!,
      growth: Number.isFinite(g) ? round(g, 2) : null,
      households,
      perHousehold,
      asThen: p.year < 2000,
    };
  });
  return rows.reverse();
}
