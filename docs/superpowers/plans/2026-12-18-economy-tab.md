# Economy Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Economy category page with an Economy tab at `/data-bank/economy/` built from PSA, DA and BLGF figures, without a chart library.

**Architecture:** New figures are observations in `data/observations.csv` (new indicators in `data/indicators.csv`), imported or entered from downloaded source files; the page `src/pages/data-bank/economy.astro` uses increment-1 components; the old address forwards via Astro `redirects`; the page gets its own `TAB_BUDGETS` entry.

**Tech Stack:** Astro 7, TypeScript, csv-parse, Vitest + jsdom + Astro container API, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-economy-tab-design.md` (addendum to `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md`).

## Global Constraints

- Original source first: PSA (OpenSTAT), then DA (Regional Field Office 02 or its bureaus) for farm figures PSA lacks for Quirino, BLGF for provincial money. scene.ph only when none can be reached: cited to scene.ph, marked "not checked by this site" on the page and in `docs/checks/economy-tab.md`. scene.ph: read individual pages only.
- Every figure: the source page or file downloaded into its own new empty scratchpad directory, the number found in the raw text, recorded in the check file with a short quote of the number; a second source credited where one exists; our own wording with no 5-word run shared with scene.ph's text.
- No chart library, no `data-chart`, no JavaScript charts. Existing tokens and components only.
- Tab budget: measured gzip rounded up to the next 512 B, never above 20480. `/sources/` budget 10240 is not raised: if it would go over, stop and report BLOCKED so the owner can be asked.
- "official" never in page text. No provincial seal. CSVs are CRLF; keep `data/sources.csv` order and append.
- PSA wins: where PSA publishes a figure, show the PSA figure; other sources only where PSA has none, or as a second credit when they agree; a differing non-PSA value goes in the check file only.
- All page text (lede, notes, captions, labels, pending and credit lines) in ASD-STE100 Simplified Technical English: descriptive sentences ≤ 25 words, one topic per sentence, active voice, simple tenses, no phrasal verbs, approved words, the same term for the same thing. Names, source titles and units unchanged. Tests check sentence length on the built page.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Growth below zero (2020: −5.6%) is drawn and labelled correctly, never as a positive bar.
2. Fixture build with no economy data → every block "Data pending", page builds.
3. Old link `/data-bank/economic` (with and without slash) forwards to `/data-bank/economy/`.
4. A farm product with both a PSA and a DA figure → shown once, with both credits if they agree; if they differ, both shown with their sources and the check file says so.
5. 360 px: no sideways scroll with long industry names and the 39-year harvest table.

---

### Task 1: New economy data (poverty detail, more farm figures, provincial money)

**Files:**
- Modify: `data/indicators.csv`, `data/observations.csv`, `data/sources.csv`, `src/config/shown.ts` (new indicator ids in `ECONOMY`), importer in `scripts/openstat-economy.ts` or `scripts/import-openstat.ts` if the PSA tables are read through it
- Create: `docs/checks/economy-tab.md`, tests in `tests/economy-data.test.ts`

**Interfaces:**
- Produces indicator ids: `poverty_margin_low_pct`, `poverty_margin_high_pct`, `poverty_line_php`; farm ids `farm_<product>_t` (crops, metric tons), `livestock_<animal>_head` (head), `fish_<kind>_t` (metric tons); `lgu_income_php`, `lgu_expenditure_php`, `income_class_text` (already defined). Each with category `economic` and a plain label.
- `ECONOMY_FARM_PREFIXES = ["farm_", "livestock_", "fish_"]` in `src/config/shown.ts`.

- [ ] **Step 1: Failing tests** in `tests/economy-data.test.ts`: every new indicator id used in observations exists in indicators.csv; poverty 2023 margin low < 10.2 < high; `poverty_line_php` 2023 > 0; at most 8 farm products per prefix group in the newest year; every observation's source id exists; `npm run check:data` passes.
- [ ] **Step 2: Run** `npx vitest run tests/economy-data.test.ts` → FAIL.
- [ ] **Step 3: Fetch and enter data.** PSA OpenSTAT 0041F3DF02A for poverty margin and line (2018, 2021, 2023 where given); PSA OpenSTAT agriculture tables (other crops, livestock and poultry inventory, fisheries) for Quirino, newest year with data, up to 8 per group by volume; DA RFO 02 or DA bureaus only for a Quirino figure PSA lacks; BLGF for provincial income and expenditure (newest fiscal year) and the income class (DOF / PSA PSGC). Re-check the stored newest GDP, growth, per person and poverty values against PSA and scene. Unreachable original → scene.ph fallback source row (name says "as read by scene.ph … not checked by this site", no licence claim of the original). Record every value in `docs/checks/economy-tab.md` (item, our value, other values found, source and URL, quoted number, status match/differs/single source/not reachable), layout as `docs/checks/land-tab.md`.
- [ ] **Step 4: Run** the test file, `npm run check:data` (Data OK), `npm test` → pass.
- [ ] **Step 5: Commit** `data: economy figures (poverty detail, farm products, provincial money)`.

### Task 2: The Economy tab page

**Files:**
- Create: `src/pages/data-bank/economy.astro`, `tests/economy-tab.test.ts`
- Modify: `astro.config.mjs` (redirect `/data-bank/economic` → `/data-bank/economy/`), `src/config/tabs.ts`, `src/config/categories.ts` and Data menu / index links (as Land did), redirect-stub skip lists in `tests/pages.test.ts`, `tests/launch/budget.test.ts`, `tests/placeholders.test.ts`, forward test in `tests/launch/links.test.ts`, `src/pages/sources.astro` only if new data files need counting
- Delete: `src/pages/data-bank/economic.astro`, `src/components/EconomySections.astro`, and `ChartWithTable`/Chart.js code only if no other page uses them (town pages do; check)

**Interfaces:**
- Consumes: Task 1 indicator ids, `ECONOMY`, `ECONOMY_INDUSTRY_PREFIX`, `ECONOMY_FARM_PREFIXES`, `ECONOMY_LOCAL_GOVERNMENT`; `createRefs`; `formatLongDate`.

- [ ] **Step 1: Failing tests** in `tests/economy-tab.test.ts` (real and fixture builds, as `tests/land-tab.test.ts`): section order Key figures, Size and growth, Per person, Where the money comes from, Poverty, Farming, Provincial government money, Sources for this page; real build contains `28,506` or `₱28.5 billion`, `134,518`, `10.2`; the 2020 growth row shows a minus sign and its bar is drawn on the negative side (Review Focus 1); no `data-chart`, `<canvas`, "NaN", "undefined", "official"; fixture build shows "Data pending" in each block; a scene.ph-sourced figure carries "not checked by this site", a PSA one does not; industries sorted biggest first; `/data-bank/economic` stub points to `/data-bank/economy/`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** per the spec order, following `src/pages/data-bank/land.astro` (cite() in page order, guarded RefMark, credits from source ids not hard-coded text). Growth below zero: BarList cannot draw negatives, so draw growth as a small inline SVG or a DataTable with signed values plus a LineSvg; builder's call, tested.
- [ ] **Step 4: Run** `npm run check:data`, `npm run typecheck`, `npm test`, `npm run test:launch` (only the Economy budget may fail; report bytes; `/sources/` must still pass, else BLOCKED).
- [ ] **Step 5: Commit** `feat: Economy tab page; Economy forwards to it`.

### Task 3: Economy budget, launch checks, docs

**Files:**
- Modify: `tests/launch/budget.test.ts` (`TAB_BUDGETS["/data-bank/economy/"]`), `tests/launch/tabs.spec.ts` (360 px and tab-bar checks), `docs/UPDATING.md` (Economy section in plain words), `docs/checks/economy-tab.md` (final status lines matching the data)

- [ ] **Step 1:** Measure, set the budget (measured rounded up to 512 B, ≤ 20480, comment with bytes and date). Over → BLOCKED.
- [ ] **Step 2:** Add launch checks; screenshots at 360 and 1280 px into the session scratchpad.
- [ ] **Step 3: Run** all four checks → pass.
- [ ] **Step 4: Commit** `feat: Economy tab budget, launch checks and docs`.
