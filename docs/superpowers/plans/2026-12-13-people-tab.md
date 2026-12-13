# Province tabs, increment 1: tab bar and People tab — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tab bar across the Data Bank and a new People tab at `/data-bank/people/` carrying census counts back to 1939, Cagayan Valley and national ranks, town shares, an age pyramid, registered voters, households, and births and deaths, with every new number checked against its original source.

**Architecture:** The People tab is one Astro page assembled from small build-time components (inline SVG and HTML bars, no chart library) fed by `data/*.csv`. Age-by-sex and voter counts get their own small CSVs with loaders and validation. Sources are shown as per-tab numbered marks linking to a numbered list. The old `/data-bank/social` and `/data-bank/other` addresses forward to the new tab.

**Tech Stack:** Astro 7 (static), TypeScript, csv-parse, Vitest + jsdom, Astro container API for component tests, Playwright launch tests (budget, a11y, links).

**Spec:** `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md` (increment 1 only). Fact checklist: its Appendix A.

## Global Constraints

- No chart library on the People tab; its HTML must not contain the string `data-chart` (that marker puts a page in the 90 KB chart tier).
- Tab budget: at most **20 KB gzip** (owner approved 13 December 2026), set just above the measured People tab size, rounded up to the next 0.5 KB. Every other budget unchanged; any other page going over its budget → stop and ask the owner.
- View-only: no `download` attributes, no CSV/JSON links for visitors.
- Page text never contains "official" (case-insensitive). Plain language. Our own wording, never scene.ph's.
- Every figure shows source, year and licence (on the People tab via the numbered list).
- No number taken from scene.ph. A figure that cannot be got from its original source, or differs from scene's, is shown "Data pending" and listed in `docs/checks/people-tab.md`.
- Census counts before 2000 are "as the province was then"; say so once.
- Colour is never the only cue (labels, legends or patterns alongside); axe contrast checks pass.
- Colours come from `src/styles/tokens.css` tokens: orange = `--color-brand` / accent scale; green = `--color-primary-*` scale. Add semantic tokens there; no hex values in components.
- Pages never declare their own h1/header/footer and never restyle Base's shared classes (`.page-banner .intro .entries .figures .notes .search-form .search-row .btn`) — enforced by `tests/pages.test.ts`.
- Sections are `<section aria-labelledby="…">` with an `h2` of that id; heading levels never skip.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Don't chain `git commit` after a test run with `;` — commit only after tests pass.
- Windows + Git Bash; CSVs are CRLF in the working copy; csv-parse rejects mixed line endings — write CSV edits preserving CRLF.

## Review Focus

1. **A social or other indicator that the People tab forgets.** Every non-on-hold indicator in categories `social` and `other` must appear on the People tab with a value or "Data pending" — pinned in Task 5.
2. **Age-by-sex or voter rows that don't add up** (a missing band, men + women ≠ total, voter bands not summing to `registered_voters`) must fail `check:data`, not draw a lopsided pyramid — pinned in Task 2.
3. **Old links** `/data-bank/social`, `/data-bank/social/`, `/data-bank/other` must land on the People tab — pinned in Task 5.
4. **Phone width:** the tab bar scrolls sideways inside itself; the page never scrolls sideways at 360 px — pinned in Task 6.
5. **Builds without the new data** (fixture builds have no `age-sex.csv` or `voters.csv`, no other provinces) must render the People tab with "Data pending" blocks, not crash or print `NaN` — pinned in Task 5.

---

### Task 1: Tab bar, tab config and the green accent tokens

**Files:**
- Create: `src/config/tabs.ts`, `src/components/TabBar.astro`
- Modify: `src/styles/tokens.css` (semantic tokens), `src/pages/data-bank/index.astro`, `src/pages/data-bank/economic.astro`, `src/pages/data-bank/environmental.astro`, `src/pages/data-bank/[category].astro` (infrastructure only), `src/pages/government.astro`, `src/pages/history.astro`, `src/pages/sources.astro`
- Test: `tests/tabs.test.ts`, `tests/components.test.ts`

**Interfaces:**
- Produces: `type Tab = { id: TabId; label: string; href: string }`, `type TabId = "overview" | "people" | "places" | "land" | "economy" | "government" | "history" | "sources"`, `export const TABS: Tab[]` in `src/config/tabs.ts`, in this order and with these hrefs: Overview `/data-bank/`, People `/data-bank/people/`, Places `/data-bank/infrastructure/`, Land `/data-bank/environmental/`, Economy `/data-bank/economic/`, Government `/government/`, History `/history/`, Sources `/sources/`. (Nearby is not listed until built.)
- Produces: `TabBar.astro` with props `{ current: TabId }`; renders `<nav class="tab-bar" aria-label="Data Bank sections"><ul>…<li><a href aria-current="page"?>label</a></li>…</ul></nav>`.
- Produces tokens: `--tab-current` (orange, accent step that passes 4.5:1 on white as text), `--accent-green` (a `--color-primary-*` step usable for bars, ≥3:1 against white), `--accent-green-text` (≥4.5:1 on white).

- [ ] **Step 1: Write failing tests**
  - `tests/components.test.ts` → `describe("TabBar")`:
    - `it("lists the tabs in order with their addresses")`: labels equal `["Overview","People","Places","Land","Economy","Government","History","Sources"]`; hrefs equal the list above.
    - `it("marks only the current tab")`: render with `current: "people"` → exactly one `[aria-current="page"]`, text "People".
    - `it("is a labelled nav")`: `nav[aria-label="Data Bank sections"]` exists.
  - `tests/tabs.test.ts` (reads `dist`): `it("shows the tab bar, with the right tab current, on every page a tab points to")`: for `[["data-bank","overview"],["data-bank/infrastructure","places"],["data-bank/environmental","land"],["data-bank/economic","economy"],["government","government"],["history","history"],["sources","sources"]]` → one `nav.tab-bar`, current text equals the tab label; and `it("does not show the tab bar elsewhere")` for `""` (home), `towns`, `atlas`, `about`, `contact`, `data-bank/institutional` → no `nav.tab-bar`.
  - `tests/contrast.test.ts` (existing file; follow its pattern) → the three new tokens meet the stated ratios against white.
- [ ] **Step 2: Run** `npx vitest run tests/components.test.ts -t TabBar` → FAIL (module not found).
- [ ] **Step 3: Implement** `tabs.ts`, `TabBar.astro` (scoped CSS: horizontal list, `overflow-x: auto` on the list, no wrapping, current tab has an orange underline using `--border-width-accent` and `--tab-current` text; focus ring from Base), the tokens, and place `<TabBar current=… />` directly after `<PageBanner … />` on each listed page. On `[category].astro` render it only when the category is `infrastructure`.
- [ ] **Step 4: Run** `npm test` → PASS (build runs in global setup).
- [ ] **Step 5: Run** `npm run test:launch` → PASS. If any page is over budget, STOP and report the page and bytes (owner decision).
- [ ] **Step 6: Commit** `feat: Data Bank tab bar on the pages each tab points to`.

---

### Task 2: Age-by-sex and voter data files, loaders and checks

**Files:**
- Create: `src/lib/people.ts`, `tests/people-data.test.ts`, fixtures `tests/fixtures/people/valid/{age-sex.csv,voters.csv}`, `tests/fixtures/people/bad/{age-sex.csv,voters.csv}`
- Modify: `src/lib/data.ts` (`PLACE_TYPES` gains `"other_province"`; `validate()` calls the new checks), `docs/UPDATING.md` (how to add rows)
- Test: `tests/people-data.test.ts`, `tests/data.test.ts`

**Interfaces:**
- CSV `data/age-sex.csv`: `place,year,band,men,women,source` — `band` is one of `AGE_BANDS`.
- CSV `data/voters.csv`: `place,as_of,band,men,women,source` — `as_of` ISO date; `band` is one of `VOTER_BANDS`.
- Produces in `src/lib/people.ts`:
  - `export const AGE_BANDS = ["0-4","5-9","10-14","15-19","20-24","25-29","30-34","35-39","40-44","45-49","50-54","55-59","60-64","65-69","70-74","75-79","80-84","85+"] as const`
  - `export const VOTER_BANDS = ["18-24","25-34","35-49","50-59","60+"] as const`
  - `export type AgeSexRow = { place: string; year: number; band: string; men: number; women: number; source: string }`
  - `export type VoterRow = { place: string; as_of: string; band: string; men: number; women: number; source: string }`
  - `loadAgeSex(dir: string): AgeSexRow[]`, `loadVoters(dir: string): VoterRow[]` — return `[]` when the file is absent.
  - `checkAgeSex(rows: AgeSexRow[], placeIds: Set<string>, sourceIds: Set<string>): string[]`
  - `checkVoters(rows: VoterRow[], placeIds: Set<string>, sourceIds: Set<string>, registered: (place: string, year: number) => number | null): string[]`
  - `bandLabel(band: string): string` → `"0-4"` → `"Under 5"`, `"85+"` → `"85 and over"`, `"60+"` → `"60 and over"`, `"18-24"` → `"18 to 24"`, `"5-9"` → `"5 to 9"`.

- [ ] **Step 1: Write failing tests** in `tests/people-data.test.ts`:
  - `loads the valid fixture` — 18 age rows, 5 voter rows, numbers parsed.
  - `returns [] when the files are absent` — `loadAgeSex("tests/fixtures/empty")` → `[]`.
  - `checkAgeSex` errors (each asserted by substring): unknown band `"5-10"`; a place/year with 17 of 18 bands → `"missing band"`; duplicate band; negative or non-integer count; unknown place; unknown source.
  - `checkVoters` errors: unknown band; missing band; bands' men+women summing to 130,306 when `registered` returns 130,307 → message contains `"130306"` and `"130307"`; `registered` returning `null` → no sum error.
  - `bandLabel` cases above.
  - In `tests/data.test.ts`: a place of type `other_province` passes `validate()`; `provinceOf` still returns the single `province`.
- [ ] **Step 2: Run** `npx vitest run tests/people-data.test.ts` → FAIL.
- [ ] **Step 3: Implement** `src/lib/people.ts` (csv-parse with `columns: true`, same style as `src/lib/officials.ts`), and wire the checks into `validate()` (voter year = year of `as_of`; `registered` reads the `registered_voters` observation for that place and year).
- [ ] **Step 4: Run** `npx vitest run tests/people-data.test.ts tests/data.test.ts` → PASS; `npm run check:data` → `Data OK`.
- [ ] **Step 5: Commit** `feat: age-by-sex and voter data files with checks`.

---

### Task 3: Gather and verify the new People numbers

Research task: data entry only, no page code. Uses Appendix A of the spec and the scene inventory as the checklist. Every value comes from the original source; scene's value is used only to compare.

**Files:**
- Modify: `data/observations.csv`, `data/sources.csv`, `data/places.csv`, `data/indicators.csv`, `data/age-sex.csv` (new), `data/voters.csv` (new), `src/config/census.ts` (new)
- Create: `docs/checks/people-tab.md`

**Interfaces:**
- Produces `src/config/census.ts`: `export const CENSUS_DATES: Record<number, string>` (ISO dates): 1939-01-01, 1948-10-01, 1960-02-15, 1970-05-06, 1975-05-01, 1980-05-01, 1990-05-01, 1995-09-01, 2000-05-01, 2007-08-01, 2010-05-01, 2015-08-01, 2020-05-01, 2024-07-01 — each confirmed from PSA material, cited in a comment.
- Produces `export const CAGAYAN_VALLEY = ["batanes","cagayan","isabela","nueva-vizcaya","quirino"]` in `src/config/census.ts`.
- Produces places: `batanes`, `cagayan`, `isabela`, `nueva-vizcaya` with type `other_province` and their PSGC codes.
- Produces indicators (`data/indicators.csv`): `household_population` (social, persons, 0), `population_rank_ph` (social, rank, 0), `province_count_ph` (social, provinces, 0).
- Produces observations: Quirino `population` for 1939, 1948, 1960, 1970, 1975, 1980, 1990, 1995; `population` 2024 for the four other provinces; `household_population` 2015, 2020, 2024; `population_rank_ph` and `province_count_ph` 2024; `registered_voters` 2025 if not present.
- Produces `data/age-sex.csv` (Quirino, 2024, 18 bands) and `data/voters.csv` (Quirino, as_of 2025-01-23, 5 bands).

- [ ] **Step 1: Read PSA's terms of use** (`https://psa.gov.ph/terms-of-use`) and quote the licence wording in the check file. Do **not** change existing licence text; the owner decides.
- [ ] **Step 2: Census 1939–1995** from PSA "Population Enumerated in Various Censuses, 1903 to 2007" (archive.org item `PhilippinesCensusofPopulationLGUs19032007`). Enter each count with a source row naming the publication, table and page. Confirm each census date.
- [ ] **Step 3: 2024 provinces** from the PSA 2024 POPCEN release (Proclamation 973 tables): the five Cagayan Valley provinces; then rank Quirino among all provinces in that table and record what the table counts as a province (whether Metro Manila or cities are separate) in the source row and the check file.
- [ ] **Step 4: Household population and age-by-sex 2024** from PSA's 2024 POPCEN age-and-sex tables for Quirino (household population); household population 2015 and 2020 from those censuses' tables. Check: men + women over all bands equals household population 2024.
- [ ] **Step 5: Registered voters 2025** from COMELEC 2025 NLE statistics (`https://comelec.gov.ph/?r=2025NLE/Statistics`), Quirino by age and sex; total and as-of date of the list.
- [ ] **Step 6: Write `docs/checks/people-tab.md`**: one table, columns `Figure | Our value | scene.ph | Source and where in it | Result` (`match` / `differs` / `not reachable`), one row per new number (the 18 age bands may be one row with "18 of 18 match" if all match, otherwise one row per differing band). For any `differs` or `not reachable`, leave the value out of the data (so the page shows "Data pending") and explain in a "To decide" list at the top.
- [ ] **Step 7: Run** `npm run check:data` → `Data OK`; `npm test` → PASS.
- [ ] **Step 8: Commit** `data: census since 1939, Cagayan Valley, age and sex, voters (checked against sources)`.

---

### Task 4: Build-time chart components and numbered source marks

**Files:**
- Create: `src/components/charts/LineSvg.astro`, `src/components/charts/BarList.astro`, `src/components/charts/SplitBar.astro`, `src/components/charts/Pyramid.astro`, `src/lib/refs.ts`, `src/components/RefMark.astro`, `src/components/RefList.astro`
- Test: `tests/charts.test.ts`, `tests/refs.test.ts`

**Interfaces:**
- `LineSvg` props `{ series: { label: string; points: { x: number; y: number }[]; dash?: boolean }[]; xLabels: number[]; label: string }` — inline `<svg aria-hidden="true" focusable="false">` with `preserveAspectRatio="none"`, `vector-effect="non-scaling-stroke"`; first and last value of the first series written as text beside the line; a second series is dashed (colour not the only cue); a visible legend when there are 2+ series.
- `BarList` props `{ items: { label: string; value: number; display: string; highlight?: boolean; href?: string }[]; label: string }` — `<ol>` of rows (rank number, name, bar, value); bar widths proportional to the largest value; highlighted item orange, others green; bar elements `aria-hidden`.
- `SplitBar` props `{ parts: { label: string; value: number; display: string }[]; label: string }` — one bar split in proportion, plus a list below with a swatch, label and display text for each part; ≤ 8 parts; swatches use a fixed token sequence.
- `Pyramid` props `{ rows: { band: string; men: number; women: number }[] }` — bands drawn top = oldest; men left in green, women right in orange; column headings "Men" and "Women"; `aria-hidden` (the age table carries the numbers).
- `src/lib/refs.ts`: `createRefs(sources: Source[]): { mark(ids: string[]): number[]; list(): { n: number; source: Source }[] }` — numbers assigned in order of first `mark` call; unknown id throws.
- `RefMark` props `{ n: number[] }` → `<sup class="ref"><a href="#ref-1">[1]</a>, <a …>[2]</a></sup>`; `RefList` props `{ items: { n: number; source: Source; years?: string }[] }` → `<ol class="refs">` with `<li id="ref-n">` showing name (linked), years, licence via `shortLicence`.
- None of these components may output the string `data-chart`.

- [ ] **Step 1: Write failing tests** (`tests/charts.test.ts`, container render + JSDOM):
  - LineSvg: one `svg[aria-hidden="true"]`; one `path`/`polyline` per series; second series has `stroke-dasharray`; legend lists both labels when 2 series; first and last values present as text; output has no `data-chart`.
  - BarList: 5 items → 5 `li`; the highlighted one has class `is-highlight`; the largest bar's width is `100%` and a half-value bar `50%`; display text present.
  - SplitBar: segment widths sum to 100% (±0.1); each part's label and display text appear in the list.
  - Pyramid: 18 rows → 18 men bars and 18 women bars; first row rendered is `85+` (oldest on top); widths relative to the largest single value across both sexes.
  - `tests/refs.test.ts`: `mark(["a","b"])` → `[1,2]`; then `mark(["b","c"])` → `[2,3]`; `list()` returns 3 entries in order; unknown id throws; RefMark links `#ref-2`; RefList `li#ref-3` contains the licence.
- [ ] **Step 2: Run** `npx vitest run tests/charts.test.ts tests/refs.test.ts` → FAIL.
- [ ] **Step 3: Implement** the components with scoped CSS using tokens only.
- [ ] **Step 4: Run** the same → PASS.
- [ ] **Step 5: Commit** `feat: build-time charts and numbered source marks`.

---

### Task 5: The People tab, forwarding and links

**Files:**
- Create: `src/pages/data-bank/people.astro`, `src/lib/census.ts` (growth and table rows), `tests/people-tab.test.ts`
- Modify: `src/components/VitalSections.astro` (chart via `LineSvg` + its existing `DataTable`, no `ChartWithTable`), `astro.config.mjs` (`redirects`), delete `src/pages/data-bank/social.astro`, `src/pages/data-bank/[category].astro` (exclude `other`), `src/lib/nav.ts` / `src/config/categories.ts` (People → `/data-bank/people/`, "Other figures" removed from the menu), `src/pages/data-bank/index.astro` (People card → new tab, counts social + other; Other card removed), `src/config/shown.ts` (`HOME_TILES` People → `/data-bank/people`), tests naming `/data-bank/social` or `/data-bank/other` (`tests/data-bank.test.ts`, `tests/pages.test.ts`, `tests/site-config.test.ts`, `tests/components.test.ts`, `tests/launch/economy.spec.ts`)

**Interfaces:**
- Consumes: Task 1 `TabBar`; Task 2 loaders and `bandLabel`; Task 3 `CENSUS_DATES`, `CAGAYAN_VALLEY`, indicators; Task 4 components and `createRefs`.
- Produces `src/lib/census.ts`: `annualGrowth(p0: number, d0: string, p1: number, d1: string): number` (percent, compound over the exact interval in years = days / 365.25), and `censusRows(ds: Dataset, place: string): { year: number; date: string; population: number; growth: number | null; households: number | null; perHousehold: number | null; asThen: boolean }[]` newest first; `asThen` true before 2000.

Page order (each a `<section aria-labelledby>` with h2, each block with `RefMark`):
1. Banner title "People", lede: population in 2024 and change since 2010 (computed, one decimal).
2. "Population at each census" — LineSvg + table (Census and date, Population, Growth a year since the census before, Households, People per household); one plain sentence that counts before 2000 cover the area as it was then; one sentence that growth is worked out by this site from the counts and census dates.
3. "Compared with Cagayan Valley" — BarList of the five provinces (Quirino highlighted) + sentence with rank and "about N of every 100 people"; the national rank sentence with what PSA counts as a province.
4. "Of every 100 people, by town" — SplitBar of six towns (town names link to town pages).
5. "Age and sex" — SplitBar of the three age groups; Pyramid; table Age / People / Men / Women; sentence that these count people living in households.
6. "Registered voters" — totals by sex (SplitBar), BarList of voter bands, table Age / Voters / Men / Women; sentences: it is the voters' list on its date, not the population.
7. "Households" — table Census / People in households / Households / People per household.
8. Other social figures not shown above (density, town living / urban share): KeyFigure cards.
9. Births and deaths — `VitalSections`.
10. "Sources for this page" — `RefList`.
A block whose data is absent shows its heading and `PendingNotice` (no chart, no table).

- [ ] **Step 1: Write failing tests** (`tests/people-tab.test.ts`):
  - `annualGrowth(203828, "2020-05-01", 210841, "2024-07-01")` rounds to `0.81`.
  - real data (`dist/data-bank/people/index.html`): one h1 "People"; one `nav.tab-bar` with People current; h2 list in the order above (ending "Sources for this page"); the census table has a row for every year in `CENSUS_DATES` that has a Quirino population observation, newest first; no `data-chart` in the HTML; no `[download]`; text has no "official"; every `a.ref` target id exists; every `RefList` item is referenced at least once.
  - **Review Focus 1:** every indicator in categories `social` and `other` not in `ON_HOLD_INDICATORS` has its label (or its section) on the page, or a "Data pending" entry naming it.
  - **Review Focus 5:** fixture build (`dist-fixture/data-bank/people/index.html`): renders; the Age and sex and Registered voters sections each contain `.pending`; no `NaN`, no `undefined` in text.
  - **Review Focus 3:** `dist/data-bank/social/index.html`, `dist/data-bank/other/index.html` exist and contain a meta refresh (or canonical) to `/data-bank/people/`; a launch-test link check visiting `/data-bank/social/` ends on `/data-bank/people/`.
  - Nav: the Data menu lists People → `/data-bank/people/` and no "Other figures"; home People tile → `/data-bank/people`.
- [ ] **Step 2: Run** `npx vitest run tests/people-tab.test.ts` → FAIL.
- [ ] **Step 3: Implement** `census.ts`, the page, the VitalSections chart swap, redirects (Astro `redirects` in `astro.config.mjs`), nav/index/tile changes; update old tests that named `/data-bank/social` or `/data-bank/other` to the new address (keep their intent: values, sources, births and deaths).
- [ ] **Step 4: Run** `npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** `feat: People tab at /data-bank/people/, old addresses forward to it`.

---

### Task 6: Tab budget, launch checks, docs and screenshots

**Files:**
- Modify: `tests/launch/budget.test.ts`, `tests/launch/a11y.spec.ts` (People tab included if pages are listed explicitly), `docs/UPDATING.md`, `README.md` (pages list)
- Test: `tests/launch/budget.test.ts`, a new launch test `tests/launch/tabs.spec.ts`

**Interfaces:**
- Produces: `TAB_BUDGET_BYTES` (≤ 20 × 1024), tier `"tab"` in `Tier`/`BUDGETS`, `TAB_PATHS = ["/data-bank/people/"]`; `tierFor` returns `"tab"` for those paths (checked after atlas and chart). Chart.js and Leaflet are disallowed in the tab tier.

- [ ] **Step 1: Measure**: `npm run test:launch`; read the People tab's measured bytes from the failure (it is ordinary until the tier exists). If > 20 KB → STOP, report bytes, owner decides.
- [ ] **Step 2: Write failing tests**: `tierFor("/data-bank/people/", "<p>x</p>")` → `"tab"`; `tierFor("/data-bank/economic/", "<p>x</p>")` → `"ordinary"`; `TAB_BUDGET_BYTES` equals the chosen value; a page in the tab tier loading Chart.js → problem reported. `tests/launch/tabs.spec.ts` (**Review Focus 4**): at 360 × 800, on `/data-bank/people/`, `document.documentElement.scrollWidth <= 360`, and the tab bar's list has `scrollWidth > clientWidth` or fits; clicking "Economy" in the tab bar lands on `/data-bank/economic/` with Economy current.
- [ ] **Step 3: Implement** the tier with a comment in the house style: "TAB, N KB: Data Bank tab pages, agreed with the owner on 13 December 2026 (at most 20 KB). Measured that day: /data-bank/people/ B bytes."
- [ ] **Step 4: Run** `npm run test:launch && npm test` → PASS; `npm run typecheck` clean; `npm run check:data` → `Data OK`.
- [ ] **Step 5: Docs**: `docs/UPDATING.md` — how to add a census year, age-by-sex rows, voter rows, a new province row; that tabs are listed in `src/config/tabs.ts`. README page list updated.
- [ ] **Step 6: Screenshots** of `/data-bank/people/` at 1280 and 360 wide (full page) into the session scratchpad for the owner's review; look at them and fix anything broken (overlaps, unreadable labels).
- [ ] **Step 7: Commit** `feat: tab page budget, launch checks and docs for the People tab`.
