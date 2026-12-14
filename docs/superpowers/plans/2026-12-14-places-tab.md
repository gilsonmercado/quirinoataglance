# Province tabs, increment 2: Places tab — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Places tab at `/data-bank/places/` with a coloured town map, a town table, town and barangay rankings and public-place counts, every new number checked against its original source; the old Public places address forwards to it.

**Architecture:** One Astro page assembled from build-time components, like the People tab (increment 1, live). New data: town and barangay population 2020 from PSA OpenSTAT (extending `scripts/import-openstat.ts`), and public-place counts and names from OpenStreetMap (a new import script). The map is an inline SVG drawn at build time from `public/geo/quirino-municipalities.geojson`.

**Tech Stack:** Astro 7 (static), TypeScript, csv-parse, Vitest + jsdom, Astro container API, Playwright launch tests.

**Spec:** `docs/superpowers/specs/2026-12-14-places-tab-design.md`, an addendum to `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md` (both bind).

## Global Constraints

- No chart or map library on the Places tab; its HTML must not contain `data-chart`.
- Tab pages: at most **20 KB gzip** (owner approved 13 December 2026). The Places tab gets its own limit, just above its measured size rounded up to the next 0.5 KB; People keeps 15 KB. Any other page over its budget, or Places over 20 KB → stop and ask the owner.
- View-only: no `download` attributes, no CSV/JSON links for visitors.
- Page text never contains "official" (case-insensitive). Plain language, our own wording, never scene.ph's.
- Every figure shows source, year and licence (numbered marks and "Sources for this page", as on the People tab).
- No number taken from scene.ph unless the original cannot be reached; then it is cited to scene.ph and marked so in `docs/checks/places-tab.md` (owner, 13 December 2026).
- Colour is never the only cue; axe contrast checks pass; shading steps ≥3:1 apart in the legend's order and labelled.
- Colours from `src/styles/tokens.css` existing scale tokens only; no new global tokens; no hex in components.
- Pages never declare their own h1/header/footer or restyle Base's shared classes; sections are `<section aria-labelledby>` with an h2.
- Growth uses `annualGrowth` from `src/lib/census.ts` (same formula as People) with census dates from `CENSUS_DATES`.
- Densest barangays: "Data pending" only; never map-measured areas.
- OpenStreetMap: licence ODbL, credit "© OpenStreetMap contributors"; the read date and the tag list are stated; counts are described as what is mapped, not a complete register.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit only after tests pass; never chain `git commit` after a test command with `;`.
- Windows + Git Bash; CSVs are CRLF in the working copy; preserve CRLF.

## Review Focus

1. **A barangay renamed, split or merged between 2020 and 2024** must get no growth (shown "–" and left out of the growth ranking), never a growth worked out against a different barangay — match by PSGC code, pinned in Task 1 and Task 4.
2. **Builds without the new data** (fixture builds have no 2020 barangay rows, no OSM rows, no names file) must render the Places tab with "Data pending" blocks and no `NaN`/`undefined` — pinned in Task 4.
3. **Old links** `/data-bank/infrastructure` and `/data-bank/infrastructure/` must land on `/data-bank/places/` — pinned in Task 4.
4. **Map with scripts off and by keyboard:** the people shading shows by default; the three shading choices are real form controls reachable by Tab and arrow keys, each with a visible label — pinned in Task 3.
5. **Phone width 360 px:** the page never scrolls sideways; the map scales down; town labels stay readable — pinned in Task 5.

---

### Task 1: Town and barangay population, 2020

**Files:**
- Modify: `scripts/import-openstat.ts`, `scripts/openstat-parse.ts` (only if a helper is needed), `data/observations.csv`, `data/sources.csv`
- Create: `docs/checks/places-tab.md`
- Test: `tests/openstat-parse.test.ts` or the existing import tests (follow the file that tests `barangaysByTown`)

**Interfaces:**
- Produces: `population` observations for year 2020 for each of the 6 municipalities and every barangay that PSA lists under Quirino in its 2020 barangay table, each with a source row naming the table; matched to `data/places.csv` by PSGC code (`psgc` column), not by name.
- Produces `docs/checks/places-tab.md` with the same table layout as `docs/checks/people-tab.md` (`Figure | Our value | scene.ph | Source and where in it | Result`) and a "To decide" list.

- [ ] **Step 1: Write failing tests** for the matching helper: a 2020 row whose PSGC code matches a 2024 barangay gets that barangay's id; a 2020 row with no matching code is reported (returned in an `unmatched` list), not dropped silently and not matched by name; the barangays of each town sum to the town's 2020 count (`checkTownSum` style) and the six towns sum to the province's 2020 count (203,828).
- [ ] **Step 2: Run** the test file → FAIL.
- [ ] **Step 3: Implement** the 2020 barangay import in `scripts/import-openstat.ts` (find the PSA 2020 table "Total Population … by Province, City, Municipality, and Barangay" for Cagayan Valley on OpenSTAT; reuse `parseTable`, `barangaysByTown`, `checkTownSum`), writing rows through the existing `mergeRows` so a re-import is idempotent. List unmatched barangays in the check file.
- [ ] **Step 4: Run** the import, then `npm run check:data` → `Data OK`; compare the six towns' 2020 counts and Diffun's growth 2020–2024 (scene: 0.91%/yr) and record them in `docs/checks/places-tab.md`.
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Commit** `data: town and barangay population 2020 (PSA)`.

---

### Task 2: Public places from OpenStreetMap

**Files:**
- Create: `scripts/import-osm.ts`, `data/osm-names.csv`, `src/lib/osm.ts`, `tests/osm.test.ts`
- Modify: `data/observations.csv`, `data/sources.csv`, `src/lib/data.ts` (`validate()` checks the names file), `package.json` (script `import:osm`), `docs/checks/places-tab.md`, `docs/UPDATING.md`

**Interfaces:**
- Produces `OSM_KINDS` in `src/lib/osm.ts`: one entry per existing indicator `osm_government_offices, osm_hospitals, osm_health_centres, osm_schools, osm_places_of_worship, osm_markets, osm_stations_terminals, osm_parks`, each `{ indicator: string; tags: string[] }` (Overpass tag filters, e.g. `amenity=school`; the full list written in the check file).
- Produces `data/osm-names.csv`: `kind,name,source` (kind = indicator id; only `osm_stations_terminals` and `osm_parks`).
- Produces `loadOsmNames(dir: string): { kind: string; name: string; source: string }[]` (`[]` if the file is absent) and `checkOsmNames(rows, sourceIds: Set<string>, kinds: Set<string>): string[]`.
- Produces observations: `quirino,<osm indicator>,<year of the read date>,<count>,osm-<read date>,…` with one source row `osm-YYYY-MM-DD` ("OpenStreetMap, read through the Overpass API on <date> within the Quirino province boundary; counts what is mapped on that date", licence "ODbL; © OpenStreetMap contributors").

- [ ] **Step 1: Write failing tests** in `tests/osm.test.ts`: `OSM_KINDS` lists exactly the 8 indicator ids that exist in `data/indicators.csv` with category `infrastructure`; `loadOsmNames("tests/fixtures/empty")` → `[]`; `checkOsmNames` reports an unknown kind, an unknown source and an empty name; the query builder `overpassQuery(kind, areaId)` contains every tag of that kind and the area id; a parsed Overpass response counts each element once even if it matches two tags of the same kind.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `src/lib/osm.ts` and `scripts/import-osm.ts` (Node `fetch` to `https://overpass-api.de/api/interpreter`, one query per kind, area = the Quirino province relation; write counts with `mergeRows`-style idempotence and the names of stations/terminals and parks, sorted by name, unnamed features counted but not listed). Be polite to the server: sequential queries, a User-Agent naming the site, no retries in a loop.
- [ ] **Step 4: Run** `npm run import:osm`, `npm run check:data` → `Data OK`; record each count with scene's (30 Sep 2026: government offices 84, hospitals and health centres 15, schools 186, worship 22, markets 5, stations and terminals 5, parks 1) in `docs/checks/places-tab.md`; per the spec, a difference is recorded, not held back. Add a short `docs/UPDATING.md` section on re-reading OpenStreetMap.
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Commit** `data: public places counted from OpenStreetMap`.

---

### Task 3: The town map

**Files:**
- Create: `src/lib/townmap.ts`, `src/components/charts/TownMap.astro`, `tests/townmap.test.ts`

**Interfaces:**
- Produces `loadTownShapes(file: string): { id: string; name: string; d: string; labelX: number; labelY: number }[]` — reads the GeoJSON, projects lon/lat to a 0–100 × 0–H viewBox (equirectangular with cos(latitude) correction; H from the province's bounding box), rounds to 1 decimal, returns `[]` if the file is absent.
- Produces `breaks(values: number[], steps = 4): number[]` — rounded class boundaries (the legend shows them as ranges).
- `TownMap` props `{ towns: { id: string; name: string; people: number | null; density: number | null; growth: number | null }[]; shapesFile?: string }` — one `<svg aria-hidden="true" focusable="false">` per shading or one SVG with three fill sets; three radio inputs in a `<fieldset>` with `<legend>Shade the towns by</legend>` and labels "People", "People per km²", "Growth a year"; the "People" input `checked`; CSS `:checked ~` shows the chosen shading and its legend; no JavaScript. A town with a null value is drawn with a hatched pattern and "No figure" in the legend. Town names written on the map as text.

- [ ] **Step 1: Write failing tests** (`tests/townmap.test.ts`, container render + JSDOM): six paths with non-empty `d` for the real GeoJSON; every `d` stays inside the viewBox; `breaks([1,2,3,4,5,6,7,8], 4)` gives 3 ascending boundaries; the fieldset has 3 radio inputs with labels and the "People" one is checked; a town with `growth: null` gets the hatch pattern and the legend has "No figure"; each town name appears as text; no `data-chart`; missing GeoJSON → component renders nothing (caller shows Data pending).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; shading steps use one existing token scale per shading (e.g. accent for people, primary for density, water for growth) with steps that are ≥3:1 against white and distinguishable in order; add those steps to `tests/contrast.test.ts` (3:1 block).
- [ ] **Step 4: Run** the tests → PASS.
- [ ] **Step 5: Commit** `feat: town map drawn at build time`.

---

### Task 4: The Places tab, forwarding and links

**Files:**
- Create: `src/pages/data-bank/places.astro`, `src/lib/places.ts`, `tests/places-tab.test.ts`
- Modify: `astro.config.mjs` (`redirects`: `/data-bank/infrastructure` → `/data-bank/places/`), delete `src/pages/data-bank/infrastructure.astro`, `src/pages/data-bank/[category].astro` (exclude `infrastructure` stays), `src/config/tabs.ts` (Places href `/data-bank/places/`), `src/pages/data-bank/index.astro` and `src/lib/nav.ts` / `src/config/categories.ts` (Public places → `/data-bank/places/`), `src/pages/sources.astro` (count `osm-names.csv` rows as figures), tests naming `/data-bank/infrastructure` (`tests/tabs.test.ts`, `tests/data-bank.test.ts`, `tests/site-config.test.ts`, others found by grep), the redirect-stub skip lists in `tests/pages.test.ts`, `tests/launch/budget.test.ts`, `tests/launch/placeholders.test.ts` (add the new stub)

**Interfaces:**
- Consumes: Task 1 observations; Task 2 `loadOsmNames`, `OSM_KINDS`; Task 3 `TownMap`, `loadTownShapes`; increment 1 `TabBar`, `BarList`, `createRefs`, `RefMark`, `RefList`, `KeyFigure`, `PendingNotice`, `annualGrowth`, `CENSUS_DATES`.
- Produces in `src/lib/places.ts`:
  - `townRows(ds: Dataset): { id: string; name: string; people: number | null; share: number | null; growth: number | null; area: number | null; density: number | null }[]` sorted by people, largest first; growth 2020→2024 via `annualGrowth`; density = the published `density_per_km2` 2024.
  - `barangayRanks(ds: Dataset, by: "people" | "growth", n = 10): { id: string; name: string; town: string; value: number }[]` — growth only for barangays with both a 2020 and a 2024 count.

Page order (each a `<section aria-labelledby>` with h2 and RefMarks):
1. Banner "Places", lede: six towns and the number of barangays (counted from `places.csv`), the largest town and its share.
2. "The six towns on a map" — TownMap + link "Zoom in on the Atlas" → `/atlas/`.
3. "The six towns" — table Town (linked) / People, 2024 / Share / Growth a year, 2020–2024 / Land area (km²) / People per km².
4. "Largest and fastest-growing" — BarList: 10 barangays with the most people; 10 fastest-growing barangays; towns by people; towns by growth; "Densest barangays" with PendingNotice and one plain sentence why.
5. "Public places" — KeyFigure cards for the 8 OSM indicators (value or Data pending), the read date, one plain sentence that the counts are what is mapped on OpenStreetMap; lists of stations and terminals and of parks (names).
6. "Sources for this page" — RefList.

- [ ] **Step 1: Write failing tests** (`tests/places-tab.test.ts`):
  - unit: `townRows` on the real data returns 6 rows, shares summing to 100 (±0.1), Diffun first; `barangayRanks(ds,"growth")` excludes a barangay without a 2020 count (**Review Focus 1**, with a crafted dataset).
  - real build `dist/data-bank/places/index.html`: one h1 "Places"; tab bar with Places current; h2 list in the order above ending "Sources for this page"; no `data-chart`; no `[download]`; no "official"; every `a.ref` target exists and every RefList item is referenced; every indicator of category `infrastructure` not on hold appears (value or "Data pending" naming it).
  - **Review Focus 2:** `dist-fixture/data-bank/places/index.html` renders; the rankings' growth block and Public places show `.pending`; no `NaN`, no `undefined`.
  - **Review Focus 3:** `dist/data-bank/infrastructure/index.html` is a stub forwarding to `/data-bank/places/`; launch link test visiting `/data-bank/infrastructure/` ends on `/data-bank/places/`.
  - Nav and Data Bank card for Public places point to `/data-bank/places/`; `TABS` Places href is `/data-bank/places/`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; update old tests to the new address keeping their intent.
- [ ] **Step 4: Run** `npm run typecheck && npm test` → PASS; `npm run test:launch` → only the Places page's budget may fail (its tier comes in Task 5); any other failure is fixed.
- [ ] **Step 5: Commit** `feat: Places tab at /data-bank/places/, old address forwards to it`.

---

### Task 5: Places budget, launch checks, docs and screenshots

**Files:**
- Modify: `tests/launch/budget.test.ts`, `tests/launch/tabs.spec.ts`, `docs/UPDATING.md`, `README.md`

**Interfaces:**
- Replaces `TAB_BUDGET_BYTES`/`TAB_PATHS` with `TAB_BUDGETS: Record<string, number>` = `{ "/data-bank/people/": 15 * 1024, "/data-bank/places/": <measured, rounded up to the next 0.5 KB, ≤ 20 * 1024> }`; `TAB_PATHS = Object.keys(TAB_BUDGETS)`; `check` uses the page's own tab budget. The comment records the owner's 20 KB approval (13 December 2026) and the measured bytes with the date.

- [ ] **Step 1: Measure** with `npm run test:launch` (the Places page fails as "tabbed"; read its bytes). Over 20 KB → stop and report.
- [ ] **Step 2: Write failing tests**: `tierFor("/data-bank/places/", "<p>x</p>")` → `"tab"`; `check("/data-bank/places/", …)` at exactly its budget reports one problem and People's budget is still 15360; `tests/launch/tabs.spec.ts` (**Review Focus 4 and 5**): at 360 × 800 on `/data-bank/places/`, `document.documentElement.scrollWidth <= 360`; with JavaScript disabled the People shading legend is visible; pressing Tab reaches the shading radios and ArrowRight switches to "People per km²", whose legend then shows.
- [ ] **Step 3: Implement** the per-page tab budgets.
- [ ] **Step 4: Run** `npm run test:launch && npm test` → PASS; `npm run typecheck`; `npm run check:data` → `Data OK`.
- [ ] **Step 5: Docs**: `docs/UPDATING.md` — re-reading OpenStreetMap, adding a census year's barangay counts, what the map shows; README pages list.
- [ ] **Step 6: Screenshots** of `/data-bank/places/` at 1280 and 360 (full page) into the session scratchpad; look at them and fix anything broken (overlaps, unreadable labels, clipped map).
- [ ] **Step 7: Commit** `feat: Places tab budget, launch checks and docs`.
