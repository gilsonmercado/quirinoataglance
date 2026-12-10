import { formatParts, latest, type Dataset, type Place } from "./data";

// The date the barangay boundary files say they are valid from (2025-02-13).
export const BOUNDARY_YEAR = 2025;

// URL part for a barangay name: "Santo Niño" -> "santo-nino".
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // the accents NFD split off, including the tilde of ñ
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function barangaysOf(ds: Dataset, townId: string): Place[] {
  return ds.places
    .filter((p) => p.type === "barangay" && p.parent === townId)
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

// A barangay id is "<town id>-<slug>" (validate() enforces the prefix).
export function barangaySlug(p: Place): string {
  return p.id.slice(`${p.parent}-`.length);
}

export function barangayHref(p: Place): string {
  return `/towns/${p.parent}/${barangaySlug(p)}`;
}

// The barangay's share of its town's population. Only compares figures of the same year.
export function shareOfTown(ds: Dataset, p: Place): { percent: number; year: number } | null {
  const own = latest(ds, p.id, "population");
  const town = latest(ds, p.parent ?? "", "population");
  if (!own || !town || own.year !== town.year || town.value === 0) return null;
  return { percent: (own.value / town.value) * 100, year: own.year };
}

// The newest census figure among these barangays: its year heads their table, its source is credited under it.
export function censusOf(ds: Dataset, barangays: Place[]) {
  return barangays
    .map((b) => latest(ds, b.id, "population"))
    .filter((point) => point !== null)
    .sort((a, b) => b.year - a.year)[0];
}

// A barangay's table cells for that census year; a figure from another year is left out.
export function barangayRow(ds: Dataset, p: Place, year: number | undefined) {
  const count = (indicator: string) => {
    const point = latest(ds, p.id, indicator);
    return point && point.year === year ? formatParts(point.value, indicator, ds).number : null;
  };
  return { name: p.name, href: barangayHref(p), population: count("population"), households: count("households") };
}
