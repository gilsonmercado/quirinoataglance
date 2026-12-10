import { latest, type Dataset, type Place } from "./data";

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
