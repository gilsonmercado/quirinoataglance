import { ON_HOLD_INDICATORS, TOWN_INDICATORS } from "../config/shown";
import type { Dataset, Indicator, Place } from "./data";

// Every place and indicator pair that some page can show:
// - the province: every indicator (Data Bank category pages; the homepage figures are a subset)
// - each municipality: the town page indicators (the Towns table and the Atlas are subsets)
export function shownPairs(ds: Dataset): { place: Place; indicator: Indicator }[] {
  const pairs: { place: Place; indicator: Indicator }[] = [];
  for (const place of ds.places) {
    for (const indicator of ds.indicators) {
      if (ON_HOLD_INDICATORS.includes(indicator.id)) continue;
      const shown = place.type === "province" || (place.type === "municipality" && TOWN_INDICATORS.includes(indicator.id));
      if (shown) pairs.push({ place, indicator });
    }
  }
  return pairs;
}
