# Quirino at a Glance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build "Quirino at a Glance", an independent static data site about Quirino province: homepage, Data Bank, municipality map, six town pages and reference pages.

**Architecture:** Astro static site. All figures live in long-format CSV files under `data/`; a small typed data layer loads and validates them; pages and charts are generated from it at build time. No server, no database, no downloads for visitors.

**Tech Stack:** Astro, TypeScript, Vitest (data layer tests), Chart.js (charts), Leaflet (map, polygons only, no tiles), Pagefind (search), Playwright + axe-core (launch checks). Node.js on the user's computer.

**Spec:** `docs/superpowers/specs/2026-12-09-quirino-site-design.md`

## Global Constraints

- Static output only; hostable free (GitHub Pages, Netlify, Cloudflare Pages).
- Site name "Quirino at a Glance" lives in one config value (`src/config/site.ts`), nowhere else hard-coded.
- Independent project: every page footer and the About page carry a disclaimer; no provincial seal; nothing called "official".
- English first; structure must not prevent Filipino later.
- Tables and charts are read-only: no download links anywhere.
- Every figure shows its source and year. Anything unverifiable shows "Data pending", never a guessed number.
- Data CSV columns: place, indicator, year, value, source, licence. Full history kept.
- Atlas: UN OCHA polygons only, no map tiles, always with a "guide, not legal boundary" note.
- WCAG 2.1 AA; every chart paired with a data table; works without JavaScript for text and tables; low page weight for slow mobile; last two versions of major browsers.
- Barangay pages, news, accounts, live feeds and copying either reference site's text, images or layout are out of scope.
- The project is a git repository (branch `main`, initialised at the user's request). Every task ends with a commit; a commit message ends with the attribution line the session was given. Never commit `node_modules/`, `dist/` or any `.env` file. Pushing happens only when the user has given a remote URL and asks for it.

## Data files (decided here, used by every task)

- `data/places.csv`: `id,name,type,psgc` (type is `province` or `municipality`). Rows: `quirino` plus `aglipay,cabarroguis,diffun,maddela,nagtipunan,saguday`.
- `data/indicators.csv`: `id,category,label,unit,decimals,glossary_id`. `category` is one of `economic,social,infrastructure,environmental,institutional,other`.
- `data/sources.csv`: `id,name,url,licence`.
- `data/observations.csv`: `place,indicator,year,value,source,licence`. An empty `value` means "data pending". Rates (for example census growth per year) are stored as the published figure, never computed from rounded years.

## Page checklist (every page task carries the lines that apply)

- Built inside `Base.astro`; one `h1`; heading levels in order; landmarks `header`, `nav`, `main`, `footer`.
- Colour, spacing and type come from `src/styles/tokens.css` variables only; no literal values in components.
- A figure is shown through `KeyFigure`, `DataTable` or `ChartWithTable`; each prints its source and year via `SourceNote`; an empty value renders `PendingNotice`.
- Clickable things are real `a` or `button` elements with a visible focus ring.
- Site name and disclaimer text come from `src/config/site.ts`.
- Reference for later pages: the homepage (Task 5), once built. Do not copy its literals.

## Review Focus

- Empty `value` cell: page shows "Data pending", never 0, NaN or a blank chart point.
- A town or indicator with no rows at all: page renders with a pending state, no crash.
- A series with one year only: chart and table still render.
- Numbers with thousands separators and a very long place or source name: table does not overflow on a 320px phone.
- Duplicate `(place, indicator, year)` or a non-numeric `value`: `npm run check:data` fails with the row number.

---


### Task 1: Scaffold, tokens and base layout

**Files:**
- Create: `.gitignore` (`node_modules/`, `dist/`, `.env*`, `.astro/`), `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/config/site.ts`, `src/styles/tokens.css`, `src/layouts/Base.astro`, `src/components/SiteHeader.astro`, `src/components/SiteFooter.astro`, `src/pages/index.astro` (placeholder), `tests/site-config.test.ts`

**Interfaces:**
- Produces: `site` from `src/config/site.ts`: `{ name: string; tagline: string; disclaimer: string; nav: { label: string; href: string }[] }`. `Base.astro` props: `{ title: string; description?: string }`, slot for `main` content.

- [ ] **Step 1: Write the failing test** `tests/site-config.test.ts`: asserts `site.name === "Quirino at a Glance"`, `site.disclaimer` contains "independent" and does not contain "official", and `site.nav` has no duplicate `href`.
- [ ] **Step 2: Run** `npx vitest run tests/site-config.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Scaffold** an Astro project in the folder root with TypeScript strict, `output: "static"`, Vitest. Implement `src/config/site.ts` and `tokens.css` (colour, spacing base 4px, type scale, focus ring, breakpoint variables). Civic, high-contrast palette; builder picks values, and each text/background pair must reach WCAG AA.
- [ ] **Step 4: Implement** `Base.astro`, `SiteHeader.astro` (nav from `site.nav`, keyboard-usable menu on mobile, skip link) and `SiteFooter.astro` (disclaimer from `site.disclaimer`).
- [ ] **Step 5: Run** the test (Expected: PASS) and `npm run build` (Expected: builds with no errors).
- [ ] **Commit:** `git add -A` then `git commit -m "feat: scaffold, tokens and base layout (task 1)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 2: Data layer and validator

**Files:**
- Create: `src/lib/data.ts`, `scripts/check-data.ts`, `tests/data.test.ts`, `tests/fixtures/` (small valid and invalid CSV sets), `data/places.csv`, `data/indicators.csv`, `data/sources.csv`, `data/observations.csv` (header rows only plus the 7 places)
- Modify: `package.json` (add `"check:data": "tsx scripts/check-data.ts"`)

**Interfaces:**
- Produces, in `src/lib/data.ts`:
  - `type Observation = { place: string; indicator: string; year: number; value: number | null; source: string; licence: string }`
  - `loadData(dir?: string): Dataset` (default `data/`)
  - `series(ds: Dataset, place: string, indicator: string): { year: number; value: number | null }[]` sorted by year ascending
  - `latest(ds: Dataset, place: string, indicator: string): { year: number; value: number; source: string } | null` (latest non-null)
  - `formatValue(value: number | null, indicatorId: string, ds: Dataset): string` (thousands separators, `decimals` and `unit` from indicators; `null` gives "Data pending")
  - `validate(dir?: string): string[]` (error messages naming the file and row; empty array means valid)

- [ ] **Step 1: Write failing tests** in `tests/data.test.ts` using fixtures: `series` is sorted; `latest` skips a trailing empty value; `latest` returns `null` for an unknown place; `formatValue(210841, "population", ds)` returns `"210,841"`; `formatValue(null, ...)` returns `"Data pending"`; `validate` reports duplicate `(place, indicator, year)`, non-numeric value, unknown place, unknown indicator and unknown source, each with its row number.
- [ ] **Step 2: Run** `npx vitest run tests/data.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the functions in `src/lib/data.ts` (CSV parsed with a small library such as `csv-parse`) and the CLI `scripts/check-data.ts` (prints errors, exits 1 if any).
- [ ] **Step 4: Run** the tests (Expected: PASS) and `npm run check:data` (Expected: exits 0 on the header-only data).
- [ ] **Commit:** `git add -A` then `git commit -m "feat: data layer and validator (task 2)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 3: Seed data, People (research task)

**Files:**
- Modify: `data/observations.csv`, `data/indicators.csv`, `data/sources.csv`

**Interfaces:**
- Consumes: the schema from Task 2.
- Produces: indicator ids used by later tasks: `population`, `households`, `persons_per_household`, `population_growth_pa`, `population_share_province`, `land_area_km2`, `density_per_km2`, `barangay_count`, `age_under15_pct`, `age_15_64_pct`, `age_65plus_pct`. Province and all 6 towns, every PSA census year available (1939 onward for the province where published).

- [ ] **Step 1: Get each figure from its primary release** (PSA census tables, PSGC, PSA land area). The two reference sites are leads only; never the source of record. Record `source` ids and licences in `sources.csv`.
- [ ] **Step 2: Add rows.** Where a figure cannot be verified, leave `value` empty.
- [ ] **Step 3: Run** `npm run check:data`. Expected: exits 0.
- [ ] **Step 4: Spot-check** five figures (including the 2024 province population and one town) against the primary table; list them in the task report with the source page used.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: seed data, people (research task) (task 3)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 4: Display components

**Files:**
- Create: `src/components/KeyFigure.astro`, `DataTable.astro`, `ChartWithTable.astro`, `SourceNote.astro`, `PendingNotice.astro`, `src/scripts/sortable-table.ts`, `src/scripts/chart.ts`, `tests/components.test.ts`

**Interfaces:**
- Consumes: `series`, `latest`, `formatValue` (Task 2).
- Produces:
  - `KeyFigure` props `{ label: string; place: string; indicator: string }`; shows value, year and `SourceNote`; empty gives `PendingNotice`.
  - `DataTable` props `{ caption: string; columns: { key: string; label: string; numeric?: boolean }[]; rows: Record<string, string | number | null>[]; sortable?: boolean }`; a real `table` with `caption` and `th scope`; sorting is progressive enhancement; numeric sort ignores thousands separators; rows scroll inside a wrapper on narrow screens.
  - `ChartWithTable` props `{ title: string; kind: "line" | "bar"; place: string; indicators: string[] }`; renders a `DataTable` of the same data always, and the chart on top when JavaScript runs; null points are skipped in the chart and shown as "Data pending" in the table.
  - `SourceNote` props `{ source: string; year: number; licence?: string }` using `sources.csv`.

- [ ] **Step 1: Write failing tests** (Astro container API): `KeyFigure` with an empty value renders "Data pending" and no `NaN`; `DataTable` renders `caption`; `ChartWithTable` with one year renders one table row; none of the components output an `a` with a `download` attribute.
- [ ] **Step 2: Run** `npx vitest run tests/components.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the components; Chart.js loaded only on pages that include a chart (dynamic import in `src/scripts/chart.ts`).
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: display components (task 4)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 5: Homepage (the reference page)

**Files:**
- Modify: `src/pages/index.astro`

**Checklist:** page checklist above, plus: key-figure row (population, municipalities, barangays, land area, density) via `KeyFigure`, using Task 3 indicators; search box (wired in Task 12, a plain `form` for now); three entry points to Data Bank, Atlas, Towns as links; no hero video; no news block.

- [ ] **Step 1: Re-read the checklist before writing. Do not work from memory.**
- [ ] **Step 2: Write a failing test** in `tests/pages.test.ts`: built `index.html` has exactly one `h1`, five key figures, and each has a source note.
- [ ] **Step 3: Implement** the page.
- [ ] **Step 4: Run** `npm run build` and the test. Expected: PASS.
- [ ] **Step 5: Report the page ready for its check.** Whoever dispatches this task sends it to the checker of its kind (one agent with `ui-consistency:verifying`, kept for every page, never the one that wrote it) and sends back what it reports; fix that.
- [ ] **Step 6: Report the status:** `done` once the check has passed, or `parked — <why>`.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: homepage (the reference page) (task 5)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 6: Calibrate the page check

**Files:** none in the repository. Scratch copy of the homepage outside the project.

- [ ] **Step 1:** Copy the finished homepage to a scratch folder outside the project; change one role on purpose (for example replace the `SourceNote` under one `KeyFigure` with hand-written text).
- [ ] **Step 2:** Run `ui-consistency:verifying` (by an agent that did not write the pages) on the copy. Expected: it reports that one difference.
- [ ] **Step 3:** If it does not, stop and tell the user the check is blind for that kind of difference. This agent is kept as the checker for Tasks 8 to 11.

### Task 7: Seed data, remaining categories (research task)

**Files:**
- Modify: `data/observations.csv`, `data/indicators.csv`, `data/sources.csv`

**Interfaces:**
- Produces: indicators in the five other categories (Economic: GDP, poverty rate, local income; Environmental: elevation, rainfall, temperature; Institutional: governors and income class, legislative district; Infrastructure and Other: public-places counts and anything else with a verifiable source). Categories with nothing verifiable keep their indicator rows with empty values.

- [ ] **Step 1:** For each category, get figures from primary sources (PSA, BLGF, DILG, PAGASA, COMELEC, OpenStreetMap, PSGC). Record source and licence.
- [ ] **Step 2:** Leave `value` empty where a figure cannot be verified; do not estimate.
- [ ] **Step 3:** Run `npm run check:data`. Expected: exits 0.
- [ ] **Step 4:** Spot-check five figures against their primary source and list them in the task report.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: seed data, remaining categories (research task) (task 7)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 8: Data Bank pages

**Files:**
- Create: `src/pages/data-bank/index.astro`, `src/pages/data-bank/[category].astro`, `tests/data-bank.test.ts`

**Checklist:** page checklist above; index lists six categories as links with indicator counts; each category page lists its indicators as `ChartWithTable` or `DataTable`; a category whose indicators are all empty shows one `PendingNotice` for the category, not six.

- [ ] **Step 1: Re-read the checklist before writing. Do not work from memory.**
- [ ] **Step 2: Write failing tests:** six category pages are built; the `infrastructure` fixture with all-empty values renders one pending notice; no page contains a `download` attribute.
- [ ] **Step 3: Implement** with `getStaticPaths` over the six categories.
- [ ] **Step 4: Run** `npm run build` and the tests. Expected: PASS.
- [ ] **Step 5: Report the page ready for its check** (checker of its kind, never the author; fix what it reports).
- [ ] **Step 6: Report the status:** `done` after the check passes, or `parked — <why>`.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: data bank pages (task 8)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 9: Town pages

**Files:**
- Create: `src/pages/towns/index.astro`, `src/pages/towns/[town].astro`, `tests/towns.test.ts`

**Checklist:** page checklist above; one template for all six towns via `getStaticPaths` from `places.csv`; sections: key figures, census history chart with table, share of province, land and density; sortable table of all six towns on the index; a town with no rows renders pending states.

- [ ] **Step 1: Re-read the checklist before writing. Do not work from memory.**
- [ ] **Step 2: Write failing tests:** exactly six town pages are built (`aglipay, cabarroguis, diffun, maddela, nagtipunan, saguday`); each has one `h1` equal to the town name; a fixture town with no rows still builds.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run build` and the tests. Expected: PASS.
- [ ] **Step 5: Report the page ready for its check** (checker of its kind, never the author; fix what it reports).
- [ ] **Step 6: Report the status:** `done` after the check passes, or `parked — <why>`.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: town pages (task 9)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 10: Atlas

**Files:**
- Create: `src/pages/atlas.astro`, `src/scripts/atlas-map.ts`, `public/geo/quirino-municipalities.geojson` (UN OCHA), `tests/atlas.test.ts`

**Interfaces:**
- Consumes: `latest` (Task 2).
- Produces: `buildLegendSteps(values: number[], steps: number): { min: number; max: number }[]` in `src/scripts/atlas-map.ts`.

**Checklist:** page checklist above; Leaflet with no tile layer, polygons only; "colour by" control (population, density, growth) as a real `select`; the same data shown in a `DataTable` below the map; the "guide, not legal boundary" note and OCHA credit visible; works as table-only without JavaScript.

- [ ] **Step 1: Re-read the checklist before writing. Do not work from memory.**
- [ ] **Step 2: Write failing tests:** `buildLegendSteps([1,2,3,4,5,6], 3)` returns three contiguous steps covering 1 to 6; a municipality with an empty value is excluded from the steps; built page contains the boundary note text.
- [ ] **Step 3: Implement.** Check the GeoJSON file's date and licence before use; if outdated or restrictive, use another open boundary source and record it in `sources.csv`.
- [ ] **Step 4: Run** `npm run build` and the tests. Expected: PASS.
- [ ] **Step 5: Report the page ready for its check** (checker of its kind, never the author; fix what it reports).
- [ ] **Step 6: Report the status:** `done` after the check passes, or `parked — <why>`.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: atlas (task 10)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 11: Reference pages

**Files:**
- Create: `data/documents.csv` (`title,year,url,description`, header only), `src/pages/about.astro`, `glossary.astro`, `sources.astro`, `contact.astro`, `plans-and-reports.astro`, `tests/reference-pages.test.ts`

**Checklist:** page checklist above; About states the independent-project disclaimer and who runs the site (the user's own wording; ask if not provided); Glossary built from `indicators.csv` `glossary_id` entries in plain language; Sources built from `sources.csv` with a count of figures per source; Plans & Reports lists `documents.csv`, and with no rows shows "No documents published yet"; Contact uses the user's contact details; leave a visible "contact details to be added" state if none are given, never a placeholder like an email at example.com.

- [ ] **Step 1: Re-read the checklist before writing. Do not work from memory.**
- [ ] **Step 2: Write failing tests:** About contains "independent" and no "official"; Plans & Reports with an empty `documents.csv` shows the empty-state sentence; Sources lists every id in `sources.csv`.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run build` and the tests. Expected: PASS.
- [ ] **Step 5: Report the page ready for its check** (checker of its kind, never the author; fix what it reports).
- [ ] **Step 6: Report the status:** `done` after the check passes, or `parked — <why>`.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: reference pages (task 11)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 12: Search

**Files:**
- Modify: `package.json` (build runs Pagefind after Astro), `src/components/SiteHeader.astro`, `src/pages/search.astro`
- Test: `tests/search.test.ts`

- [ ] **Step 1: Write a failing test:** after build, `dist/pagefind/` exists and `search.html` contains a labelled search input.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement** Pagefind indexing (index `main` only) and wire the homepage search form to `/search`.
- [ ] **Step 4: Run** `npm run build` and the test. Expected: PASS.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: search (task 12)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

### Task 13: Launch checks and update guide

**Files:**
- Create: `tests/launch/links.test.ts`, `tests/launch/a11y.spec.ts`, `tests/launch/budget.test.ts`, `tests/launch/placeholders.test.ts`, `docs/UPDATING.md`
- Modify: `package.json` (add `"test:launch"`)

- [ ] **Step 1: Write the checks:** every internal link in `dist/` resolves; axe-core reports no WCAG 2.1 AA violations on every page at 320px and 1280px; each page's HTML plus CSS plus JS stays under a stated weight budget (builder sets a number and records it in the test); no page contains "Lorem", "Your Website", "example.com" or "TODO"; no `download` attributes.
- [ ] **Step 2: Run** `npm run build && npm run test:launch`. Expected: PASS. Fix what fails.
- [ ] **Step 3: Write** `docs/UPDATING.md` for one person: edit a CSV, run `npm run check:data`, run `npm run build`, where the output goes to publish.
- [ ] **Step 4: Report to the user:** the list of "Data pending" cells, so they know what still needs a source.
- [ ] **Commit:** `git add -A` then `git commit -m "feat: launch checks and update guide (task 13)"`, ending the message with the attribution line you were given. Do not commit if the task's tests or check failed.

---

## Self-review notes

- **Spec coverage:** Goals 1 to 9 map to Tasks 5, 3/7, 8, 10, 9, 11 (glossary), 2 and 13 (update ease), 4 and 13 (speed, no-JS), 13 (dead links). Non-goals appear in Global Constraints.
- **Type consistency:** `series`, `latest`, `formatValue` and `validate` have one signature each (Task 2) and are used the same way in Tasks 4, 8, 9 and 10.
- **Spec call changed here:** the data model gained two small files (`places.csv`, `indicators.csv`, plus `sources.csv` and `documents.csv`) so pages and the Sources page can be generated. The spec's six observation columns are unchanged.
