# Quirino at a Glance — Economy and farming Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the Data Bank's Economy page and the homepage Economy tile with official PSA figures on the economy, poverty and rice and corn harvests.

**Architecture:** The existing OpenSTAT import gains six tables, parsed by pure functions with consistency checks, and writes ordinary rows to `data/`. The existing `/data-bank/economic` page gets its own section layout built from the shared figure, chart and table components.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright, Chart.js. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-quirino-economy-design.md`

## Global Constraints

- Static site; no new dependencies; colour literals only in `src/styles/tokens.css`; WCAG 2.1 AA; no sideways scroll at 320 px; every figure also in a table that works without JavaScript.
- Every figure shows source, year and licence (`No licence stated by PSA; attributed to PSA`). Tables and charts are view-only. The word "official" never appears.
- Figures come from the PSA OpenSTAT API by import; never typed or adjusted by hand.
- Page-weight budgets are not raised: ordinary 8 KB, town 8.5 KB, atlas 70 KB, chart 90 KB.
- API base `https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/`; POST `{"query":[],"response":{"format":"csv"}}`.
- GDP and per person: **current prices**. Growth: **constant 2018 prices**, as published.
- On the page, "current prices" is worded "in the money of that year"; growth is worded "after removing price rises".
- Local government income, expenditure and income class stay "Data pending".
- Commit messages end with the attribution line given in the dispatch.

### UI checklist (page tasks carry it)

1. `Base.astro`; one `h1` from `PageBanner`; sections `h2`.
2. Semantic tokens only; shared patterns (`.figures`, `.intro`, `.notes`) live in Base.
3. Figures: `KeyFigure`; series: `ChartWithTable`; tables: `DataTable`; missing: `PendingNotice`; credits: `SourceNote`.
4. Visible focus ring.

## Review Focus

1. Units: PSA's GDP table is in thousand pesos; a reader must see millions that are really millions.
2. The current, unfinished year must not appear as a full harvest.
3. A table that changes shape on a future re-import (new year column, renamed header, footnote marks on "Quirino") must stop the import or be handled, never silently shift values.
4. Negative growth (2020) shows with its sign on the chart and in the table.
5. 38 years of harvests on a 320 px phone: readable, no sideways page scroll.

---

### Task 1: Import the economy, poverty and harvest figures

**Files:**
- Create: `scripts/openstat-economy.ts` (pure parsers and checks), `tests/openstat-economy.test.ts`
- Modify: `scripts/import-openstat.ts`, `data/indicators.csv`, `data/glossary.csv`, `data/observations.csv`, `data/sources.csv`, `data/last-checked.txt` (written by the importer), `src/config/shown.ts` and `scripts/report-pending.ts` only if needed to keep them truthful

**Interfaces:**
- Tables (under the API base):
  - `2A/PPA/0012A5FPPA0.px` GDP: columns `At Current Prices <year>`; row `..Quirino`; values in **thousand pesos**.
  - `2A/PPA/0032A5FPPA2.px` growth: columns `At Constant 2018 Prices <y1>-<y2>`; the observation year is `y2`.
  - `2A/PPA/0092A5FPPA8.px` per person: columns `At Current Prices <year>`; pesos.
  - `2A/PPA/0022A5FPPA1.px` by industry: first column `Sector`, second `Geolocation`; columns as GDP; thousand pesos; 16 sectors.
  - `1F/FY/0031F3DF020.px` poverty: columns `Poverty Incidence among Population (%) <year>`; row label `....Quirino a/, b/, c/` (footnote marks follow the name).
  - `2E/CS/0012E4EVCP0.px` harvests: first column `Ecosystem/Croptype` (use `Palay` and `Corn`), second `Geolocation` (`....Quirino`); columns `<year> Annual`; metric tons.
- `valuesByYear(csv: string, opts: { province: string; column: RegExp; key?: { header: string; value: string } }): Map<number, number>` — finds exactly one row for the province (after stripping leading dots and trailing footnote marks), matching `key` when given; `column` has one capture group for the year; throws naming what was expected when no column matches, the row is missing or found twice; cells that are not numbers (PSA writes `..`) are left out.
- `sectorValues(csv: string, province: string, year: number): { sector: string; value: number }[]`.
- Indicators (`category` `economic`): existing `gdp_current_php` (PHP million, 0 decimals; stored = thousand pesos ÷ 1000, rounded), `gdp_growth_pct` (1), `gdp_per_person_php` (0, rounded), `poverty_incidence_pct` (1); new `palay_production_t` and `corn_production_t` (unit `metric tons`, 0), and one `gdp_industry_<slug>` per sector (PHP million, 0, label = PSA's sector name).
- Sources: `psa-openstat-ppa-2025` (short_name `PSA Provincial Product Accounts`), `psa-openstat-poverty-2023` (`PSA poverty statistics`), `psa-openstat-crops` (`PSA palay and corn statistics`). Each `name` gives the table title(s) and what the site did (unit conversion).
- Checks that stop the import: GDP ÷ per person is within 15% of the province's 2024 population for 2024 (catches a unit change); the 16 sectors of the latest year sum to within 0.5% of GDP for that year; exactly 16 sectors; each series is non-empty.
- A harvest year is imported only when its `Annual` cell is a number **and** the year is earlier than the year of the import date.

- [ ] **Step 1: Failing tests** with small inline CSVs:

```ts
expect(valuesByYear(gdpCsv, { province: "Quirino", column: /^At Current Prices (\d{4})$/ }).get(2025)).toBe(28505750.31);
expect(valuesByYear(povertyCsv, { province: "Quirino", column: /^Poverty Incidence among Population \(%\) (\d{4})$/ }).get(2023)).toBe(10.2); // row "....Quirino a/, b/, c/"
expect(valuesByYear(growthCsv, { province: "Quirino", column: /^At Constant 2018 Prices \d{4}-(\d{4})$/ }).get(2020)).toBe(-5.62);
// throws: no matching column; province absent; province twice
// harvest: "2026 Annual" = ".." is absent; a numeric current-year Annual is dropped by the year rule
// unit check throws when GDP is given in millions; sector sum check throws when one sector is missing
```

- [ ] **Step 2: Run** `npx vitest run tests/openstat-economy.test.ts` — FAIL.
- [ ] **Step 3: Implement**, then `npm run import:openstat`. A second run changes nothing but the date. Existing population and barangay rows must be byte-identical.
- [ ] **Step 4:** Add glossary entries for any new term shown. Run `npm run check:data`, `npm test`, `npm run typecheck` — PASS. If the network fails or a check trips, report BLOCKED with the numbers.
- [ ] **Step 5: Commit** `feat: import economy, poverty and harvest figures from PSA`.

### Task 2: The Economy page and homepage tile

**Files:**
- Create: `src/components/EconomySections.astro`
- Modify: `src/pages/data-bank/[category].astro` (renders `EconomySections` for `economic`; other categories unchanged), `src/config/shown.ts` (Economy tile gets `figures: [{ indicator: "gdp_current_php" }]`; the list of what the economy page shows)
- Test: `tests/data-bank.test.ts`, `tests/pages.test.ts`

**Page content, in order** (`h2` headings verbatim):
1. `Key figures`: `KeyFigure` ×4 — `Size of the economy`, `Per person`, `Growth in a year`, `People below the poverty line`.
2. `Size of the economy`: one sentence `Everything produced in Quirino in a year (gross domestic product), in the money of that year.`; `ChartWithTable`.
3. `Growth`: `How much more was produced than the year before, after removing price rises.`; `ChartWithTable`.
4. `Per person`: `ChartWithTable`.
5. `Where the money comes from`: `DataTable` of the 16 industries for the latest year, largest first, sortable, columns `Industry`, `PHP million`; one `SourceNote`.
6. `Poverty`: `The share of people whose income is too low to cover basic food and other needs.`; `ChartWithTable`. If PSA's footnotes a/, b/, c/ on the Quirino row can be read from the PSA table notes and change the meaning, state them in one sentence; otherwise say nothing about them.
7. `Farming`: two `ChartWithTable` — `Rice (palay) harvest`, `Corn harvest`.
8. `Local government money`: the three pending indicators with `PendingNotice`.

A series with no value shows `PendingNotice` in its place.

- [ ] **Step 1: Failing tests**: built economy page has the eight `h2` in that order; the industry table has 16 rows in descending order; GDP key figure text equals the formatted latest observation and names its source and year; the 2020 growth value shows a minus sign; no harvest row for the current year; other category pages keep their headings; the homepage Economy tile shows the GDP figure with source, year and licence.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `npm run test:launch`, `npm run typecheck` — PASS. The economy page is in the chart tier; the homepage must stay under 8 KB.
- [ ] **Step 5: Commit** `feat: economy and farming page, economy tile on the homepage`.

### Task 3: Visual check and docs

**Files:**
- Modify: `docs/UPDATING.md`, `README.md`
- Test: none new

- [ ] **Step 1:** Screenshots at 320 and 1280 of `/` and `/data-bank/economic` into the scratchpad; read each; fix overlap, overflow, unreadable axis labels or numbers.
- [ ] **Step 2:** Docs for the owner: what `npm run import:openstat` now brings in, and which figures remain pending.
- [ ] **Step 3:** Delete `node_modules/.vitest-cache`; `npm run check:data`, `npm run build`, `npm test`, `npm run test:launch`, `npm run typecheck` — PASS.
- [ ] **Step 4: Commit** `docs: economy and farming`.
