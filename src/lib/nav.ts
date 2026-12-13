import type { Dataset } from "./data";
import { categoryHref, categoryInfo, LISTED_CATEGORIES } from "../config/categories";

export type NavLink = { label: string; href: string };
export type NavItem = NavLink | { label: string; items: NavLink[] };
// What site.ts declares: group items are either listed or composed at build from a data source.
export type NavSpec = NavLink | { label: string; items: NavLink[] | "categories" | "towns" };

// Group item lists for Data and Towns come from categories.ts and places.csv, never hand-copied.
export function buildNav(spec: NavSpec[], data: Dataset): NavItem[] {
  return spec.map((entry) => {
    if (!("items" in entry)) return entry;
    if (entry.items === "categories") {
      return {
        label: entry.label,
        items: [
          { label: "Data Bank overview", href: "/data-bank" },
          ...LISTED_CATEGORIES.map((id) => ({ label: categoryInfo[id].title, href: categoryHref(id) })),
        ],
      };
    }
    if (entry.items === "towns") {
      return {
        label: entry.label,
        items: [
          { label: "Towns overview", href: "/towns" },
          ...data.places.filter((p) => p.type === "municipality").map((p) => ({ label: p.name, href: `/towns/${p.id}` })),
          // The header has no room for another top-level link, so the leaders page sits with the towns.
          { label: "Elected leaders", href: "/government" },
        ],
      };
    }
    return { label: entry.label, items: entry.items };
  });
}

export const flatLinks = (nav: NavItem[]): NavLink[] => nav.flatMap((n) => ("items" in n ? n.items : [n]));
