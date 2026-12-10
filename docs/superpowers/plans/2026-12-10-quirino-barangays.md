# Quirino at a Glance — Barangays (Stage 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give all 132 barangays of Quirino their own page and census figures, a table on each town page, and a map of each town's barangays.

**Architecture:** Barangays become rows in `data/places.csv` with a `parent` town, imported from the PSA table the site already reads. Official boundaries are turned into one small GeoJSON file per town, committed to the repo, and used twice: drawn into each barangay page as static SVG at build time, and loaded by a Leaflet map page.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright + axe, Leaflet, Pagefind. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-quirino-barangays-design.md`

## Global Constraints

- Static Astro site; no new runtime or dev dependencies.
- Colour literals only in `src/styles/tokens.css` (and `public/favicon.svg`); existing literal-value and contrast tests are extended, never weakened.
- WCAG 2.1 AA; no sideways scrolling at 320 px; text, tables and the menu work without JavaScript.
- Every figure shows source, year and licence. Tables and charts stay view-only.
- No provincial seal; the word "official" never appears; the footer disclaimer stays.
- Exactly 132 barangays: Aglipay 25, Cabarroguis 17, Diffun 33, Maddela 32, Nagtipunan 16, Saguday 9.
- Barangay figures: total population 2024 (`population`) and number of households 2024 (`households`), source id `psa-openstat-popcen-2024`.
- Barangay URL: `/towns/<town-id>/<slug>`. Place id: `<town-id>-<slug>`.
- Boundary source: OCHA COD-AB "Philippines - Subnational Administrative Boundaries", from NAMRIA and PSA, licence `CC BY-IGO`, https://data.humdata.org/dataset/cod-ab-phl ; source id `ocha-cod-ab-phl`. Match by PSGC code: feature `adm4_srcid` = `PH` + `places.csv` `psgc`. Boundaries are described as a guide, not legal boundaries, and as simplified.
- Page-weight budgets (gzip HTML+CSS+JS+JSON): ordinary 8 KB (barangay pages are ordinary), atlas 70 KB (every `/atlas/` route), chart 90 KB, and a new town tier for `/towns/` and `/towns/<town>/` set just above the largest page as built and never above 15 KB.
- Commit messages end with the attribution line given in the dispatch.

### UI checklist (every page task carries it)

1. Page holder `src/layouts/Base.astro`; never a page-local header or footer.
2. One `h1` per page, from `PageBanner` (`title`, `lede`, `crumbs`); sections are `h2`.
3. Semantic tokens only; shared patterns (`.figures`, `.entries`, `.intro`, `.notes`) live in Base and are not re-declared.
4. Figures: `KeyFigure`. Tables: `DataTable`. Missing data: `PendingNotice`. Credits: `SourceNote`.
5. Visible `:focus-visible` ring on everything focusable.
6. No homepage hero or tiles on inner pages.

## Review Focus

1. Repeated names (the same barangay name in two towns): each page, link, figure and map shape belongs to the right town.
2. Names with `ñ`, brackets, full stops or Roman numerals: readable on the page, clean and stable in the URL.
3. A barangay far smaller than its neighbours: still visible in the locator drawing and reachable on the map.
4. Phone at 320 px: a 33-row table and the map stay usable with no sideways page scroll.
5. JavaScript off or the boundary file fails to load: every figure and link is still on the page.

---

### Task 1: Barangays in the data model

**Files:**
- Modify: `src/lib/data.ts`
- Create: `src/lib/barangays.ts`
- Test: `tests/data.test.ts`, `tests/barangays.test.ts`, fixture `tests/fixtures/barangays/` (copy of `tests/fixtures/towns/` plus barangay rows, two of which share a name in different towns)

**Interfaces:**
- `Place` gains `parent?: string` (the town id; empty for province and towns).
- `src/lib/barangays.ts`:
  - `slugify(name: string): string` — lowercase, `ñ`→`n`, other accents stripped, every run of non-alphanumerics → one `-`, no leading or trailing `-`.
  - `barangaysOf(ds: Dataset, townId: string): Place[]` — sorted by name (`localeCompare`, numeric).
  - `barangaySlug(p: Place): string` — `p.id` without the `<parent>-` prefix.
  - `barangayHref(p: Place): string` — `/towns/<parent>/<slug>`.
  - `shareOfTown(ds: Dataset, p: Place): { percent: number; year: number } | null` — barangay population ÷ town population × 100 for the same year; null when either is missing or the years differ.
- `validate` accepts type `barangay`; errors when a barangay's `parent` is empty or not a municipality id, when its id does not start with `<parent>-`, when `psgc` is not 10 digits, or when two places share a `psgc`.

- [ ] **Step 1: Failing tests**

```ts
expect(slugify("Santo Niño")).toBe("santo-nino");
expect(slugify("San Antonio (Poblacion)")).toBe("san-antonio-poblacion");
expect(slugify("Dist. II")).toBe("dist-ii");
// same name in two towns: two places, two hrefs, each in its own town's list
expect(barangaysOf(ds, "aglipay").map(barangayHref)).toContain("/towns/aglipay/san-antonio");
expect(barangaysOf(ds, "diffun").map(barangayHref)).toContain("/towns/diffun/san-antonio");
expect(shareOfTown(ds, brgy)).toEqual({ percent: 25, year: 2024 });
expect(shareOfTown(ds, brgyWithoutPopulation)).toBeNull();
// validate: one assertion per new error, each matching the file, row and reason
```

- [ ] **Step 2: Run** `npx vitest run tests/barangays.test.ts tests/data.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Keep `parent` optional so existing fixtures still load. Check every existing use of `places` filters by `type`, including `scripts/report-pending.ts`, so barangays do not appear in town lists or flood the pending report.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: barangays in the data model`.

### Task 2: Import the 132 barangays from PSA

**Files:**
- Modify: `scripts/openstat-parse.ts`, `scripts/import-openstat.ts`, `data/places.csv`, `data/observations.csv`, `data/last-checked.txt` (written by the importer)
- Test: `tests/openstat-parse.test.ts` (or the existing importer test file)

**Interfaces:**
- Consumes: `slugify` from Task 1.
- `barangaysByTown(rows: TableRow[], provinceIdx: number): { town: TableRow; barangays: TableRow[] }[]` — each barangay row (depth +4) belongs to the nearest town row (depth +2) above it.
- `checkBarangays(groups, expectedTotal: number): void` — throws naming the town and the numbers when the total is not 132, when a town's barangays do not sum to the town for `POP` or `HH`, or when two barangays in one town slugify to the same value.
- `places.csv` header becomes `id,name,type,psgc,parent`.

- [ ] **Step 1: Failing tests** with a small inline table: grouping is right when two towns each have a barangay with the same name; `checkBarangays` throws on a wrong total, a population sum off by one, a households sum off by one, and a duplicate slug.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**, then run `npm run import:openstat`. PSGC codes come from the json-stat2 metadata via `codeIndex`, as the towns' already do. Barangay rows are replaced (not appended twice) on a second run.
- [ ] **Step 4: Verify** `places.csv` has 132 barangays with the per-town counts in Global Constraints; run the importer a second time and `git diff data/` shows no change except possibly the date; `npm run check:data`, `npm test` — PASS. If the network call fails, report BLOCKED; never type figures by hand.
- [ ] **Step 5: Commit** `feat: import population and households for all 132 barangays`.

### Task 3: Barangay boundaries

**Files:**
- Create: `scripts/build-barangay-boundaries.mjs`, `public/geo/barangays/<town-id>.geojson` (6 files)
- Modify: `data/sources.csv` (row `ocha-cod-ab-phl`, short_name `OCHA, NAMRIA and PSA boundaries`), `package.json` (script `build:barangay-boundaries`)
- Test: `tests/barangay-boundaries.test.ts`

**Interfaces:**
- Usage: `node scripts/build-barangay-boundaries.mjs <path to phl_admin4.geojson>`. The file is the level-4 member of the `phl_admin_boundaries.geojson.zip` resource of the HDX dataset (about 205 MB: read it line by line, one feature per line). A copy extracted on 10 December 2026 may be at `C:/Users/ASUS TUF/AppData/Local/Temp/claude/s/390019138180/scratchpad/hdx-bounds/x/phl_admin4.geojson`; otherwise download it. Never commit it.
- Each output feature: `{ type: "Feature", properties: { id, name }, geometry }` where `id` and `name` come from `places.csv`, matched by PSGC code.
- Geometry is simplified (Douglas–Peucker, written in the script) and rounded to 4 decimals. The script fails if any of the 132 places has no feature, or any ring collapses to fewer than 4 points (keep the unsimplified ring instead of dropping a small barangay).

- [ ] **Step 1: Failing tests** on the committed files: six files; feature ids per file equal `barangaysOf(town)` ids exactly; every ring has ≥ 4 points and is closed; all coordinates inside lon 121.0–122.4, lat 15.9–16.8; each file ≤ 10 KB gzip; sources.csv has `ocha-cod-ab-phl` with licence `CC BY-IGO`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement and run the script.** Choose the largest tolerance that looks right and meets the 10 KB limit.
- [ ] **Step 4: Run** `npm test`, `npm run check:data` — PASS.
- [ ] **Step 5: Commit** `feat: barangay boundaries from OCHA COD-AB`.

### Task 4: A page for each barangay

**Files:**
- Create: `src/pages/towns/[town]/[barangay].astro`, `src/components/LocatorMap.astro`, `src/lib/locator.ts`
- Modify: `tests/launch/helpers.ts`, `tests/launch/a11y.spec.ts`, `tests/launch/budget.test.ts`, `src/styles/tokens.css` (only if a new token is needed)
- Test: `tests/barangay-pages.test.ts`, `tests/locator.test.ts`

**Interfaces:**
- Consumes: Task 1 helpers, Task 3 files.
- `locatorPaths(geo: FeatureCollection, highlightId: string, size = 100): { viewBox: string; others: string; here: string }` — SVG path data in integer units, north up, aspect ratio kept (longitude scaled by cos of mid latitude), consecutive duplicate points removed. All other barangays are one path string. Throws if `highlightId` is absent.
- `LocatorMap.astro` props `{ townId: string; placeId: string; label: string }`: inline `<svg role="img" aria-label={label}>`, no script; the highlighted shape differs by outline as well as fill, and gets a marker circle when its bounding box is under 6 units in both directions.
- `helpers.ts`: `launchPages(): string[]` — every built page except barangay pages, plus one barangay page per town and the one with the longest name. The browser tests (a11y, budget, overflow) use it.

**Page content, in order:** `PageBanner` (title = barangay name; lede `A barangay of <Town>, Quirino.`; crumbs All towns → town); "Key figures" with two `KeyFigure` (label `People living here`, `Households`); the share sentence `<x.x>% of <Town>'s population in <year> (worked out by this site from the census figures).` or nothing when `shareOfTown` is null; "Where it is" with `LocatorMap` (label `Map of <Town> with <Barangay> highlighted`), the boundary `SourceNote` and the sentence `Boundaries are a guide, not legal boundaries; shapes are simplified.`; "Other barangays in <Town>" as links. The page's search result title is `<Barangay>, <Town>` using `data-pagefind-meta="title[data-title]"`.

- [ ] **Step 1: Failing tests**: `locatorPaths` (integer output, highlight separate from others, a tiny polygon keeps ≥ 3 distinct points, throws on unknown id, north is up); built pages from the real data: 132 barangay pages exist; two same-named barangays in different towns show their own figures, crumbs and search title; each has one `h1` in `.page-banner`, both figures with source, year and licence, the boundary credit, an `svg[role="img"]`, and no `<script>` other than those Base already adds. Launch: `launchPages()` includes exactly 7 barangay pages (6 if the longest is already included) and axe, 320 px overflow and the ordinary budget pass on them.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** If a page exceeds 8 KB, coarsen the drawing (smaller `size`) or trim markup; do not raise the budget.
- [ ] **Step 4: Run** `npm test`, `npm run test:launch`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: a page for each of the 132 barangays`.

### Task 5: Barangay table on town pages

**Files:**
- Modify: `src/pages/towns/[town].astro`, `tests/launch/budget.test.ts`
- Test: `tests/towns.test.ts`

**Interfaces:**
- Consumes: `barangaysOf`, `barangayHref`, `shareOfTown`; `DataTable` (`sortable`, first column `hrefKey`).
- New section after "Key figures": `h2` `Barangays`; table caption `Barangays of <Town>, <year> census`; columns `Barangay`, `Population`, `Households`, `Share of town (%)`; one `SourceNote` for the census source with year and licence; a link `See these barangays on a map` → `/atlas/barangays?town=<town-id>`.
- `budget.test.ts`: `export const TOWN_BUDGET_BYTES` and tier `"town"` for `/towns/` and `/towns/<town>/` only (not barangay pages), with a comment giving the measured sizes.

- [ ] **Step 1: Failing tests**: each town page lists exactly its barangays (count per Global Constraints) with links that resolve to built pages; `tierFor("/towns/diffun/", "<p>")` is `"town"` or `"chart"` as the markup decides, `tierFor("/towns/diffun/andres-bonifacio/", "<p>")` is `"ordinary"`; `TOWN_BUDGET_BYTES <= 15 * 1024`; existing section headings are all still present.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run test:launch` — PASS.
- [ ] **Step 5: Commit** `feat: sortable barangay table on each town page`.

### Task 6: Barangay map page and Atlas menu

**Files:**
- Create: `src/pages/atlas/barangays.astro`, `src/scripts/barangay-map.ts`
- Modify: `src/config/site.ts` (Atlas becomes `{ label: "Atlas", items: [Town map → /atlas, Barangay map → /atlas/barangays] }`), `src/pages/atlas.astro` (one link to the barangay map), `tests/launch/budget.test.ts` (atlas tier covers every `/atlas/` route)
- Test: `tests/atlas.test.ts`, `tests/site-config.test.ts`, `tests/launch/nav.spec.ts`, `tests/launch/barangay-map.spec.ts`

**Interfaces:**
- Consumes: `buildLegendSteps`, `stepIndex` from `src/scripts/atlas-map.ts`; Task 3 files at `/geo/barangays/<town-id>.geojson`.
- Page: `PageBanner` (title `Barangay map`, lede `Pick a town to see its barangays. The tables list the same figures as the map.`, crumbs Atlas); a labelled `<select>` of the six towns (hidden without JavaScript); the map, coloured by population in 5 steps with a legend; each shape labelled with the barangay name (labels may hide where they would overlap, the name stays on tap and as the shape's accessible name); tapping a shape shows name, population, households and a link `Open barangay page`; one `DataTable` per town (name linked, population, households) with the census `SourceNote`; the boundary credit and guide sentence.
- `?town=<id>` preselects; unknown or missing value selects the first town. Only the selected town's GeoJSON is fetched.
- Load failure shows `The map could not be loaded. The tables below have the same figures.`

- [ ] **Step 1: Failing tests**: built page has six tables totalling 132 linked rows and the credit; nav has the Atlas dropdown with exactly those two links; browser: default town draws 25 shapes; `?town=diffun` draws 33 and fetches only `diffun.geojson`; changing the select redraws; tapping a shape shows a link that matches `barangayHref`; with the GeoJSON blocked the error text and all tables show; with JavaScript off the tables show; no overflow at 320; axe passes.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** The header grows on every page: if an ordinary page goes over 8 KB, trim markup; do not raise that budget.
- [ ] **Step 4: Run** `npm test`, `npm run test:launch`, `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `feat: barangay map and Atlas menu`.

### Task 7: Visual check, docs, wrap-up

**Files:**
- Modify: `docs/UPDATING.md` (barangay figures come from `npm run import:openstat`; how to rebuild boundaries), `README.md`
- Test: none new

- [ ] **Step 1:** Delete `node_modules/.vitest-cache`; `npm run check:data`, `npm run build`, `npm test`, `npm run test:launch`, `npm run typecheck` — all PASS.
- [ ] **Step 2:** Screenshots at 320 and 1280 into the scratchpad of: `/towns/diffun`, a barangay page in Diffun and the smallest barangay by area, `/atlas/barangays`, `/atlas/barangays?town=saguday`, the open Atlas dropdown, a search for a repeated barangay name. Read each one; fix overlap, overflow, unreadable labels or an invisible highlight.
- [ ] **Step 3:** Update the docs for the site owner, checking each command against `package.json`.
- [ ] **Step 4: Commit** `docs: barangays`.
