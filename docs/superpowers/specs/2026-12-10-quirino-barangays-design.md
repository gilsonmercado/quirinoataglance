# Quirino at a Glance — Barangays (Stage 2)

## Intent and why

The owner wants an open website with all the data about Quirino, readable by residents, students and the planning office. Today the smallest place on the site is a town. This stage adds all 132 barangays: a page each, their census figures, and a map of each town's barangays.

"Open" means open to read. Tables and charts stay view-only.

## Goals

1. Every one of the 132 barangays has its own page with its 2024 census population and number of households.
2. A reader can find a barangay from its town page, from site search, and from the barangay map.
3. A map shows one town's barangays at a time, labelled and coloured by population, usable on a phone.
4. Every figure shows source, year and licence, as everywhere else on the site.

## Non-goals

- Barangay officials, history, photos, schools or health facilities (later stages, each needing its own source).
- Census years before 2024 per barangay (no source confirmed).
- One map of all 132 barangays at once.

## Anti-goals (failure even if it works)

- A figure attached to the wrong barangay. Several names repeat across towns.
- Information that exists only on the map: the same figures must be in a table.
- A slow site on a cheap phone.

## What exists

- `scripts/import-openstat.ts` already reads the PSA OpenSTAT 2024 table "Total Population, Household Population, and Number of Households by Province, City, Municipality, and Barangay: Cagayan Valley". It counts the barangay rows (132) but does not keep them.
- `data/places.csv` (id, name, type, psgc) holds the province and six municipalities. `data/observations.csv` holds figures with source and licence.
- Town pages are `/towns/<town>`. The atlas (`/atlas`) is a Leaflet map of the six towns with a table fallback; boundaries in `public/geo/quirino-municipalities.geojson` (geoBoundaries).
- Boundaries for barangays: "Philippines - Subnational Administrative Boundaries" (OCHA COD-AB) on the Humanitarian Data Exchange, from NAMRIA and PSA, licence CC BY-IGO. Checked on 10 December 2026: the level-4 file (`phl_admin4.geojson`, valid from 2025-02-13) has exactly 132 features for Quirino (Aglipay 25, Cabarroguis 17, Diffun 33, Maddela 32, Nagtipunan 16, Saguday 9). Property `adm4_srcid` is `PH` plus the PSGC code (e.g. `PH0205701001`). The Quirino extract is about 1 MB unsimplified.

## Approaches considered

- **A. One town's barangays per map (chosen by the owner).** Easy to tap on a phone, small download.
- **B. All 132 on one province map.** Shows the whole province at once, but small shapes are hard to tap and the page is heavier.

## Design

### Data

- Each barangay is a place: type `barangay`, its PSGC code, and the town it belongs to. The importer adds them from the PSA table; they are not typed by hand.
- Figures per barangay: total population (2024) and number of households (2024), under the existing 2024 census source.
- The import stops with an error if: there are not 132 barangays; any town's barangays do not add up to the town's published population and households; or a barangay has no matching boundary by PSGC code.
- Web addresses sit under the town, so repeated names do not clash: `/towns/diffun/<barangay>`.

### Barangay page

```
Towns › Diffun › [Barangay]
═══ [Barangay] ═══            (orange banner)
[ Population 2024 ]  [ Households 2024 ]
Share of Diffun's population: x%   (marked as worked out by this site)
Where it is: small drawing of Diffun with this barangay highlighted
Other barangays in Diffun: links
```

The drawing is made when the site is built, so it needs no JavaScript.

### Town page

Gains a sortable table of its barangays (name linking to the page, population, households, share of the town), with source, year and licence, and a link to that town's barangay map.

### Barangay map

- A new page under the atlas. The reader picks a town and sees its barangays, named and coloured by population. Tapping one shows its figures and a link to its page.
- The same figures are listed in a table on the page, so the page is complete without JavaScript or if the map fails.
- The map loads only the chosen town's boundaries.
- In the header, **Atlas** becomes a dropdown: Town map, Barangay map.

### Credits

The boundary source (name, publisher, NAMRIA and PSA, CC BY-IGO, link, that shapes were simplified) appears on the map page, with the drawing on barangay pages, and on the Sources page. Boundaries are described as a guide, not legal boundaries, as the town map already does.

## Constraints (carried from earlier stages)

- Static Astro site; colours only from `src/styles/tokens.css`; WCAG 2.1 AA; no sideways scrolling at 320 px; works without JavaScript apart from the interactive maps and search; no new runtime dependencies; no provincial seal; never "official".
- Page-weight budgets (gzip HTML+CSS+JS): ordinary 8 KB, atlas 70 KB, chart pages 90 KB. Barangay pages must fit 8 KB; the barangay map page falls in the atlas tier.

## Calls made by Claude (not discussed with the owner)

- A town page with up to 33 table rows will not fit the 8 KB ordinary budget. Town pages get their own budget, set just above the largest one as built and no more than 15 KB.
- The OCHA boundaries are used rather than the GitHub copy first mentioned, because their licence is stated for the data itself.
- The existing town map keeps its current boundaries; replacing them is not part of this stage.
- Site search finds barangays by name and shows the town beside it.
- The Atlas becomes a dropdown with those two entries.

## Left to the builder

Layout details within the existing components (`PageBanner`, `KeyFigure`, `DataTable`, `SourceNote`), how boundaries are simplified and split per town, map labelling at small sizes, the exact colour steps (within contrast rules), and the column added to `places.csv`.
