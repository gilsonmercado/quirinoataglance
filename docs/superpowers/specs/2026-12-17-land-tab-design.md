# Quirino at a Glance — Land tab (province tabs, increment 3)

Addendum to `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md`. Everything there still holds: the owner's decisions of 13 December 2026, the constraints, the verification rule and the anti-goals. Increments 1 (People) and 2 (Places) are live.

## Intent

A reader should be able to answer, without leaving the tab: how big Quirino is; how high and how rugged it is, town by town; which rivers and mountains it has; which protected areas cover it; and what its weather is like through the year. This covers scene.ph's "Land" section (Appendix A of the main spec), in our own look and words, with every number checked against its original source where that source can be reached.

## What the owner decided (17 December 2026)

He approved the proposed design as a whole ("ok"). That covers the contents and order below, the build without a chart library, the sources rule (scene.ph only where the original cannot be reached, cited and marked), keeping the NASA weather estimate rather than a distant PAGASA station, the forwarding of the old address, and a measured page budget under the 20 KB tab cap.

## Approaches considered

1. **Rebuild the existing Land and climate page as a tab with the increment-1 components (chosen).** Simple bars and tables drawn at build time; no chart library. Cost: no hover tooltips on the weather chart; the table beside it gives the same numbers.
2. **Keep the current page and its Chart.js weather chart, add the new blocks.** Rejected: it stays in the 90 KB chart tier, unlike the other tabs, and the chart needs JavaScript.
3. **Add a relief (height) map of the province.** Rejected for now: a shaded height map is an image or a heavy SVG; the heights-by-town table and bars carry the facts. Can be a later addition.

## The Land tab (`/data-bank/land/`), in this order

1. **Banner** "Land", with a lede computed from the data: land area, and how high the land rises (lowest to highest point).
2. **Key figures** (cards): land area (km²); lowest, average and highest point (m); whether the province is inland (no coastline); the centre point (latitude, longitude). Each card has its source mark; a missing figure shows "Data pending".
3. **Heights by town:** a table (Town linked to its town page, Lowest, Average, Highest, all in metres) and bars of the average height per town (BarList). Note in plain words that the heights are worked out from a satellite elevation model with this site's simplified town outlines.
4. **Rivers:** how many rivers are mapped, and the longest ones, each with its length inside Quirino and its whole length where known (for example the Cagayan River, 102.3 of 521.5 km). Bars of the length inside Quirino.
5. **Mountains:** how many named peaks are mapped, and the highest ones with their height (for example Mount Dialanese, 1,808 m). Note the difference from the highest point of the elevation model if both are shown (a mapped summit height and a 30 m model are not the same measure; say so in one line).
6. **Protected areas and river basin:** Casecnan Protected Landscape and the Cagayan River Basin, each a sentence with its source; area figures only if the original source gives them.
7. **Weather through the year:** rain per month as bars and average temperature per month as a line or bars (existing components: BarList, LineSvg), each with the month table beside it; the yearly rain and the average temperature as two figures. Labelled "estimate", with one plain sentence on what the estimate is (NASA POWER, a satellite and weather-model estimate for a point inside the province, 2001–2025).
8. **Climate type:** Type III under PAGASA's climate map (no very pronounced dry or wet season; relatively dry from November to April), with its source. One sentence names the nearest PAGASA weather station (Casiguran, Aurora, on the coast, about 51 km away) and says why its readings are not used here.
9. **Know your hazards:** the existing box, unchanged.
10. **Sources for this page:** the numbered list, as on the other tabs.

The Land and climate page (`/data-bank/environmental`) forwards to `/data-bank/land/`. The Land tab in the tab bar, the Data menu and the Data Bank index card point to the new address. Nothing that page shows today disappears: every indicator it lists appears on the Land tab with a value or "Data pending" (rainy days included).

## New data, each checked against its original source

- **Land area:** already stored (Land Management Bureau 2019 masterlist via PSA OpenSTAT). Check against scene (3,139.48 km²).
- **Heights:** already stored for each town (Copernicus DEM). The province lowest/average/highest: computed from the same model and boundaries, or from the town figures where that is exact (lowest and highest are; the average is not, and must be computed or shown per town only).
- **Centre point and inland:** worked out from the province outline already in the site (`public/geo/`), stated as this site's calculation.
- **Rivers and peaks:** OpenStreetMap. Overpass has banned this network (Places tab, December 2026), so per the owner's instruction the figures are taken from scene.ph's page, cited to scene.ph, marked in the check file and on the page as not checked by this site, with ODbL credit to OpenStreetMap contributors. If our own read becomes possible later, it replaces them (same rule as Places).
- **Protected area and river basin:** the original source (DENR / Biodiversity Management Bureau listing and the proclamation or law for Casecnan; the river basin from the DENR River Basin Control Office or NWRB) if it can be reached; otherwise scene.ph, cited and marked.
- **Climate type:** PAGASA's climate map (1951–2010) if reachable; otherwise scene.ph, cited and marked.
- **Weather by month:** already stored (NASA POWER). Not replaced.

Every number is listed in `docs/checks/land-tab.md` with our value, scene's value, the source and where in it, and match/differs/not reachable, as for People and Places.

## Constraints specific to this tab

- **Page size:** the Land tab gets its own measured limit (its measured gzip size rounded up to the next 0.5 KB, never above 20 KB), as Places did. If it would exceed 20 KB, stop and ask the owner.
- **No chart library and no `data-chart` marker** on the tab; no JavaScript for the charts.
- Existing colour tokens only; increment-1 components reused (TabBar, KeyFigure, BarList, LineSvg, DataTable, RefMark, RefList, PendingNotice).
- Phone width 360 px: no sideways scrolling of the page.
- The word "official" never appears in page text.

## Non-goals

A height or relief map; hazard figures of our own; land use or forest cover figures (no source chosen yet; may come in a later increment); changes to the Atlas or the town pages.

## Anti-goals

- A satellite or model estimate presented as a measurement.
- scene.ph's figures presented as checked by this site.
- A weather station's readings presented as Quirino's weather.

## Left to the builder

Component names; how many rivers and peaks to list (up to 10 each); whether temperature is drawn as a line or bars; the exact wording of the climate type sentence (our own words, from the source); how the centre point is computed (stated in the check file).
