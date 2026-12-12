# Land, weather and hazards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the Land and climate category (satellite-model climate, elevation per town) on its own page, add elevation to town pages, and add a "Know your hazards" box linking to government hazard maps.

**Architecture:** Two re-runnable import scripts (`import:climate`, `import:elevation`) write observations/sources into `data/*.csv`, with pure, unit-tested helpers in separate `scripts/*.ts` files (same split as `openstat-economy.ts`/`openstat-vital.ts`). A new route `src/pages/data-bank/environmental.astro` (like `economic.astro`/`social.astro`) shows the figures; town pages get an elevation block.

**Tech Stack:** Astro 7, TypeScript, Vitest, tsx, csv-parse, Chart.js; dev-only `geotiff` package for reading Copernicus DEM tiles.

**Spec:** docs/superpowers/specs/2026-12-12-quirino-land-climate-design.md

## Global Constraints

- Static site; colours from tokens only; WCAG 2.1 AA; works at 320 px with no sideways page scroll and no table column hidden; works without JavaScript (tables carry every figure); view-only.
- Page-weight budgets (gzip) are never raised: ordinary 8192 B, town tier 8704 B (/towns/ only), atlas 70 KB, chart tier 92160 B. Other category pages and town pages must not get heavier than their budget (town pages are ~84.7 KB of 92160 B).
- The letters "official" (also "officially", "unofficial") never appear in page text. Say "government's own maps".
- Every figure shows source, period and licence. Climate is labelled a satellite-model estimate; elevation is labelled as from a 30 m satellite elevation model using the site's simplified municipal boundaries.
- One new dependency only: `geotiff`, in `devDependencies`. No other new dependency.
- Values are never typed by hand: they come from the import. The NASA licence text is read from NASA's site by the implementer; if no open licence statement is found, use "No licence stated by NASA; attributed to NASA POWER".
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Delete `node_modules/.vitest-cache` before final test runs. Commands: `npm test`, `npm run typecheck`, `npm run check:data`, `npm run build`, `npm run test:launch`.
- Existing indicators `elevation_lowest_m`, `elevation_average_m`, `elevation_highest_m`, `rainfall_annual_mm`, `temperature_mean_c` (category `environmental`) in `data/indicators.csv` are filled; `rainy_days` and `river_count` stay pending (no data).

## Review Focus

- NASA gives mm per day, not per month: monthly mm = per-day value × days in month (28 for February); a test pins this with a known value.
- NASA fill value (-999) or fewer than 12 months must stop the import, never be stored as data.
- A town polygon that covers no DEM pixel (or fewer than 1,000) must stop the import, not store zeros.
- Elevation: nodata pixels (void, ocean value) must be excluded from average/lowest.
- Re-running an import replaces only its own rows, never duplicates, and leaves other sources' rows untouched.
- The new page at 320 px and with JavaScript off; and the old `/data-bank/environmental/` address still works.

---

### Task 1: Climate import

**Files:**
- Create: `scripts/climate.ts` (pure helpers), `scripts/import-climate.ts` (network + writing), `tests/climate.test.ts`
- Modify: `package.json` (script `import:climate`), `data/indicators.csv`, `data/sources.csv`, `data/observations.csv` (via the import), `src/config/shown.ts`, `docs/UPDATING.md`

**Interfaces:**
- Produces (in `scripts/climate.ts`):
  - `monthlyMm(perDay: number, month: number): number` — month 1–12, per-day × days in month (February = 28), rounded to whole mm.
  - `parseClimatology(json: unknown): { period: { from: number; to: number }; rainPerDay: number[]; tempC: number[]; rainAnnualPerDay: number; tempAnnualC: number }` — throws if a parameter lacks 12 months, any value is -999 or non-finite, or the period cannot be read from the response.
  - `climateRows(parsed, placeId: string, sourceId: string, licence: string): Row[]` — observation rows (`place,indicator,year,value,source,licence`) with year = `period.to`; includes 12 monthly rainfall rows, 12 monthly temperature rows, `rainfall_annual_mm` (sum of the 12 rounded months) and `temperature_mean_c` (NASA annual mean, 1 decimal).
  - `checkAnnualAgrees(parsed): void` — throws when the sum of unrounded monthly mm differs from `rainAnnualPerDay × 365` by more than 1%.
- Consumes: `mergeRows`, `toCsv`, `mergeSources`, `Row` from `scripts/openstat-parse.ts`; `loadData`, `provinceOf` from `src/lib/data.ts`.
- Monthly indicator ids (24 new rows in `data/indicators.csv`, category `environmental`, glossary key optional): `rainfall_m01_mm` … `rainfall_m12_mm` ("Rainfall in January" … unit `mm`, 0 decimals) and `temperature_m01_c` … `temperature_m12_c` (unit `°C`, 1 decimal). Add `RAIN_MONTHS: string[]` and `TEMP_MONTHS: string[]` (12 ids each, January first) and `CLIMATE_INDICATORS` to `src/config/shown.ts`.

- [ ] **Step 1: Write failing tests** in `tests/climate.test.ts`: `monthlyMm(8.2, 2) === 230` (8.2×28=229.6→230) and `monthlyMm(8.2, 1) === 254` (254.2→254); `parseClimatology` on a fixture shaped like NASA's response (`properties.parameter.PRECTOTCORR` and `T2M` with keys JAN…DEC and ANN; take the real shape from one live response saved under `tests/fixtures/climate/`) returns the period; it throws on a missing month, on -999, and on a response without a readable period; `climateRows` returns 26 rows with year = period.to and `rainfall_annual_mm` equal to the sum of the twelve monthly rounded values; `checkAnnualAgrees` throws when the annual is 5% off.
- [ ] **Step 2: Run** `npx vitest run tests/climate.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Implement `scripts/climate.ts`** with the signatures above.
- [ ] **Step 4: Run** the test file — expect PASS.
- [ ] **Step 5: Implement `scripts/import-climate.ts`**: fetch `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR,T2M&community=AG&longitude=<lon>&latitude=<lat>&format=JSON` (with retry; the server can be flaky; add the `start`/`end` parameters if the API requires them) for the province climate point (centre of the six municipal polygons' combined bounding box in `public/geo/quirino-municipalities.geojson`; state the coordinates in the source name), run `parseClimatology` + `checkAnnualAgrees`, replace only its own rows (`SRC_CLIMATE = "nasa-power-climate"`) in `data/observations.csv` for place `quirino`, add the source row (name plain-language: "NASA POWER, modelled monthly rainfall and temperature for a point near <coordinates> (MERRA-2 satellite-model estimate, <from>–<to>); not a weather-station reading", URL the POWER site, licence per Global Constraints, short_name "NASA POWER climate"), add the 24 indicators. Add script `"import:climate": "tsx scripts/import-climate.ts"`.
- [ ] **Step 6: Run** `npm run import:climate`, then `npm run check:data` and `npm test` — expect all PASS; the run twice gives no diff the second time (except `data/last-checked.txt` if the script writes it, same as other imports).
- [ ] **Step 7: Document** the new command in `docs/UPDATING.md` (one short entry, same style as the economy one) and **commit**.

### Task 2: Elevation import

**Files:**
- Create: `scripts/elevation.ts` (pure helpers), `scripts/import-elevation.ts`, `tests/elevation.test.ts`
- Modify: `package.json` (devDependency `geotiff`, script `import:elevation`), `data/observations.csv`, `data/sources.csv`, `docs/UPDATING.md`

**Interfaces:**
- Produces (in `scripts/elevation.ts`):
  - `type Grid = { west: number; north: number; pixel: number; width: number; height: number; values: ArrayLike<number> }` (north-west corner, square pixel size in degrees, row-major values; `nodata` pixels are `NaN` or `-32768`).
  - `polygonStats(grid: Grid, rings: number[][][]): { lowest: number; average: number; highest: number; pixels: number }` — pixel centres inside the polygon (outer ring minus holes, even-odd), nodata excluded; lowest/average/highest rounded to whole metres; `pixels` = count used. Throws if `pixels === 0`.
  - `combineStats(parts: Stats[]): Stats` — province from town results: lowest = min, highest = max, average = pixel-weighted mean, pixels = sum.
  - `checkStats(town: Stats): void` — throws if `pixels < 1000` or average not within [lowest, highest].
- Consumes: `mergeRows`, `toCsv`, `mergeSources` from `scripts/openstat-parse.ts`.
- Produces data: rows for `elevation_lowest_m`, `elevation_average_m`, `elevation_highest_m` for each of the six town places and for `quirino`, year = the current year, source `copernicus-dem-30m`.

- [ ] **Step 1: Write failing tests** in `tests/elevation.test.ts` using a 4×4 synthetic grid (known values, one nodata cell, pixel 1) and a square polygon covering the middle 2×2 cells: assert the exact lowest, average, highest and `pixels === 4`; a polygon with a hole excludes the hole's pixels; a polygon covering no pixel throws; nodata is excluded; `combineStats` of two known parts gives the weighted average; `checkStats` throws for 999 pixels and for average above highest.
- [ ] **Step 2: Run** `npx vitest run tests/elevation.test.ts` — expect FAIL.
- [ ] **Step 3: Implement `scripts/elevation.ts`** with the signatures above (ray-casting even-odd; pixel centre = west + (col+0.5)×pixel).
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Add `geotiff` as devDependency** (`npm install --save-dev geotiff`) and implement `scripts/import-elevation.ts`: download the Copernicus DEM GLO-30 tiles that cover the municipal bounding box (lon 121.28–122.06, lat 15.93–16.64: tiles N15/N16 × E121/E122; URL pattern `https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N<lat>_00_E<lon>_00_DEM/Copernicus_DSM_COG_10_N<lat>_00_E<lon>_00_DEM.tif`) into a git-ignored cache directory (add to `.gitignore`; files are 13–48 MB and are never committed), read only the windows overlapping each town polygon, compute `polygonStats` per town from `public/geo/quirino-municipalities.geojson` (match features to places by id aglipay, cabarroguis, diffun, maddela, nagtipunan, saguday), run `checkStats` on each and verify the province highest equals the highest town, write rows, and add the source row (name plain-language: "Copernicus DEM GLO-30, a 30 metre satellite elevation model, summarised for each town by this site using its own simplified municipal boundaries, so values near the edges can differ a little from the government's own", URL the Copernicus DEM page, licence per Copernicus terms as read from its page by the implementer, short_name "Copernicus DEM"). The tiles' own licence/attribution wording is read from the tile product page and quoted in the source licence column. Add script `"import:elevation": "tsx scripts/import-elevation.ts"`.
- [ ] **Step 6: Run** `npm run import:elevation`; print the 7 result lines and sanity-check them (province lowest is above 0 m, highest in the Sierra Madre is above 1,000 m; if not, stop and investigate); then `npm run check:data` and `npm test` — expect PASS.
- [ ] **Step 7: Document** in `docs/UPDATING.md` (including that the tiles download into a cache folder and are not committed) and **commit** (do not commit the cache).

### Task 3: Land and climate page, town elevation, hazards box

**Files:**
- Create: `src/pages/data-bank/environmental.astro`, `src/components/LandSections.astro`, `src/components/HazardsBox.astro`, `tests/land.test.ts`
- Modify: `src/config/shown.ts` (`LAND` ids: province elevation trio, `rainfall_annual_mm`, `temperature_mean_c`; pending `rainy_days`, `river_count`), `src/pages/towns/[town].astro` (or the town page file in `src/pages/towns/`; elevation block), `src/lib/data.ts` only if a helper is needed, `docs/UPDATING.md`, `README.md` if it lists pages, `tests/budget.test.ts` only for a comment fix if needed (never the numbers)
- Follow exactly what Economy and People did for the route (`economic.astro`, `social.astro`, `EconomySections.astro`, `VitalSections.astro`, `[category].astro`, `CategoryList.astro`, any list of own-route categories in `src/lib/` or tests).

**Interfaces:**
- Consumes: indicator ids from Tasks 1–2 (`RAIN_MONTHS`, `TEMP_MONTHS`, `rainfall_annual_mm`, `temperature_mean_c`, `elevation_*_m`), `loadData`, `series`, `provinceOf`, `ChartWithTable`, `KeyFigure`, `SourceNote`, `PendingNotice`, `DataTable`.
- Produces: the page at `/data-bank/environmental/` and the town elevation block.

- [ ] **Step 1: Write failing tests** in `tests/land.test.ts` (style of `tests/data-bank.test.ts`, built HTML or rendered components as the existing tests do): the Land and climate page contains the annual rainfall and mean temperature key figures with their source note and the words "satellite-model estimate" (or the wording chosen, which must contain "estimate"); a monthly table with 12 rows of rainfall and temperature; an elevation table with the six towns plus province (lowest, average, highest); "Data pending" for rainy days and rivers; the hazards box with two outbound links (Project NOAH `https://noah.up.edu.ph/know-your-hazards`, and MGB's geohazard page found by the implementer, which must be checked to open) and none of the strings `High`, `Low`, `Moderate` as ratings; a town page shows that town's three elevation values; no page text matches `/official/i`; the climate page has no raw per-day NASA numbers.
- [ ] **Step 2: Run** `npx vitest run tests/land.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `LandSections.astro` (key figures; monthly rainfall chart with table through the shared chart component — add an opt-in prop for month labels instead of years if the component needs it, leaving existing pages unchanged; temperature in the same table; elevation table; pending notices), `HazardsBox.astro` (plain text: the site shows no hazard figures; residents should use the government's maps and ask the local disaster office), the route `environmental.astro` (shows the sections once figures exist, otherwise the category list, like `economic.astro`), and the town elevation block (small table or three key figures; keep town pages within the chart-tier budget).
- [ ] **Step 4: Run** `npx vitest run tests/land.test.ts` and `npm test` — expect PASS, including the page-weight budget tests with no change to any budget. If a budget fails, shrink the page (do not raise the budget).
- [ ] **Step 5: Run** `npm run typecheck`, `npm run check:data`, `npm run build`, `npm run test:launch` (rerun once if a network-suspended error appears) — expect all PASS, with the new page checked at 320 px and for accessibility by the existing launch tests (extend them to include the new page if they list pages by hand).
- [ ] **Step 6: Run** `npm run report:pending` and confirm only `rainy_days` and `river_count` remain pending among environmental indicators; update the Data Bank category blurb in `src/config/categories.ts` only if it is now wrong.
- [ ] **Step 7: Update** `docs/UPDATING.md` and `README.md` for the new page and commit.
