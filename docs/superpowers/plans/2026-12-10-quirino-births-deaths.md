# Quirino at a Glance — Births and deaths Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show registered births and deaths for Quirino (2013 to latest) and its six towns (latest year) on the People page and on each town page.

**Architecture:** The existing OpenSTAT import gains four vital-statistics tables, parsed by pure functions in a new module that reuses `scripts/openstat-parse.ts` (`parseTable`, `findOnce`, `childrenOf`, `checkSameNames`, `checkSum`), and writes ordinary rows to `data/`. The People page (`/data-bank/social`) gets a "Births and deaths" part after its existing sections; town pages get two key figures.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright, Chart.js. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-quirino-births-deaths-design.md` (read its "Rules settled before planning").

## Global Constraints

- Static site; no new dependencies; colour literals only in `src/styles/tokens.css`; WCAG 2.1 AA; no sideways scroll at 320 px; every figure also in a table that works without JavaScript.
- Every figure shows source, year and licence (`No licence stated by PSA; attributed to PSA`). Tables and charts are view-only. The word "official" never appears.
- Figures come from the PSA OpenSTAT API by import; never typed or adjusted by hand.
- Page-weight budgets are not raised: ordinary 8 KB, town 8.5 KB, atlas 70 KB, chart 90 KB.
- API base `https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/`; POST `{"query":[],"response":{"format":"csv"}}`.
- Births and deaths are by **usual residence** (of the mother for births), never by place of occurrence.
- Schools stay "Data pending".
- Commit messages end with the attribution line given in the dispatch.

### UI checklist (page tasks carry it)

1. `Base.astro`; one `h1` from `PageBanner`; sections `h2`.
2. Semantic tokens only; shared patterns (`.figures`, `.intro`, `.notes`) live in Base.
3. Figures: `KeyFigure`; series: `ChartWithTable`; tables: `DataTable`; missing: `PendingNotice`; credits: `SourceNote`.
4. Visible focus ring.

## Review Focus

1. A row for a different "Quirino" (a town in Isabela, Ilocos Sur…) or "President Quirino" must never be taken for the province or its towns.
2. Place of occurrence columns sit beside usual residence in the same CSV; picking the wrong column inflates Cabarroguis (1,788 instead of 482 births).
3. When PSA adds 2024 (or later years) to the series tables, the import must not duplicate a year or leave a gap.
4. The province series row in the series tables starts with a `…` character, not dots; it must still be found at province level.
5. A town with 0 deaths of a kind (maternal deaths are mostly 0) shows 0, not "Data pending".

---

### Task 1: Import births and deaths

**Files:**
- Create: `scripts/openstat-vital.ts` (pure parsers and checks), `tests/openstat-vital.test.ts`
- Modify: `scripts/import-openstat.ts`, `scripts/openstat-parse.ts` (only if `parseTable` must count a leading `…` as dots), `data/indicators.csv`, `data/glossary.csv`, `data/observations.csv`, `data/sources.csv`, `data/last-checked.txt` (written by the importer), `docs/UPDATING.md` table count if it names one

**Interfaces:**
- Tables (under `1A/VS/`):
  - `BI/0221A1ABIR0.px` births series: columns `<year> Both Sexes`, `<year> Male`, `<year> Female`; province row `….QUIRINO` (2013–2023 seen).
  - `DE/0361A1ADEA0.px` deaths series: same column shape; row `....QUIRINO`.
  - `BI/0011A1ABIB8.px` births 2024: columns `Usual Residence Both Sexes` (use) and `Place of Occurrence …` (never use); province `....QUIRINO`, towns `......Aglipay` etc.
  - `DE/0021A1BDED6.px` deaths 2024: columns `Total Deaths Place of Usual Residence`, `Infant Deaths Place of Usual Residence`, `Maternal Deaths Place of Usual Residence` (use) and `… Place of Occurrence` (never use).
  - The latest-year tables carry their year only in the title (`…Philippines: 2024`); read it from the px `TITLE=` line, as `checkTableMeta` does for economy tables. For all four tables, stop the import if the title no longer matches the expected wording (year part aside).
- `vitalSeries(csv: string): Map<number, number>` — the Quirino province row (upper-case `QUIRINO` at province level), `<year> Both Sexes` columns.
- `vitalLatest(csv: string, columns: Record<string, string>): { province: Record<string, number>; towns: { name: string; values: Record<string, number> }[] }` — province row and exactly the six towns under it (`Aglipay, Cabarroguis, Diffun, Maddela, Nagtipunan, Saguday`); `columns` maps a key to the exact CSV header; checks each column's six towns sum to the province.
- `joinYears(series: Map<number, number>, latest: { year: number; value: number }, today: string): Map<number, number>` — series wins on overlap; latest added only when absent; throws on a gap from 2013 to the last year; drops years ≥ the import date's year.
- Indicators (`category` `social`, unit `persons`, 0 decimals): `births_registered`, `deaths_registered`, `infant_deaths_registered`, `maternal_deaths_registered`. Province rows for every year; town rows for the latest year.
- Sources: `psa-openstat-births`, `psa-openstat-deaths`; short names `PSA births` and `PSA deaths`; names in plain words: "PSA OpenSTAT, registered births by the mother's usual residence, as published. This site leaves out the year still under way" (deaths alike, "by usual residence"). Same text in the importer and `data/sources.csv`.
- Glossary entries: `registered_birth`, `registered_death`, `infant_death`, `maternal_death`, `usual_residence`.

- [ ] **Step 1: Failing tests** with small inline CSVs built from the real rows (copy the shapes above):

```ts
expect(vitalSeries(birthsSeriesCsv).get(2013)).toBe(3619);        // row "….QUIRINO"
expect(vitalSeries(deathsSeriesCsv).get(2021)).toBe(1524);
const b = vitalLatest(births2024Csv, { births: "Usual Residence Both Sexes" });
expect(b.province.births).toBe(2750);
expect(b.towns.find(t => t.name === "Cabarroguis")!.values.births).toBe(482);   // not 1788
// a "......Quirino" town row (Isabela) before the province is ignored; "President Quirino" is ignored
// throws: a seventh or missing town; towns not summing to the province; province twice; unknown cell mark
expect(joinYears(new Map([[2022, 3210], [2023, 3155]]), { year: 2024, value: 2750 }, "2026-12-10").get(2024)).toBe(2750);
// series value wins when the series already has 2024; a gap (2021 missing) throws; a 2026 value is dropped
// maternal deaths of 0 are kept as 0
```

- [ ] **Step 2: Run** `npx vitest run tests/openstat-vital.test.ts` — FAIL.
- [ ] **Step 3: Implement**, then `npm run import:openstat`. A second run changes nothing but the date. All existing rows must be byte-identical. Expected after import: births 2024 province 2,750; deaths 2024 province 1,237; infant 33; maternal 1 (or PSA's newer published values, which the report states).
- [ ] **Step 4:** `npm run check:data`, `npm test`, `npm run typecheck` — PASS. If the network fails or a check trips, report BLOCKED with the numbers.
- [ ] **Step 5: Commit** `feat: import births and deaths from PSA`.

### Task 2: Births and deaths on the People page and town pages

**Files:**
- Create: `src/components/VitalSections.astro`
- Modify: the People page (`src/pages/data-bank/[category].astro`, or a new `src/pages/data-bank/social.astro` excluded from `[category]` the way `economic` is, if measuring shows the new styles or size would crowd other category pages), `src/pages/towns/[town].astro`, `src/config/shown.ts` (`VITAL = { births, deaths, infant, maternal }` indicator ids; town page list)
- Test: `tests/data-bank.test.ts`, `tests/pages.test.ts`

**People page, after the existing population sections** (`h2` verbatim): `Births and deaths`
1. Key figures: `KeyFigure` ×3 — `Births`, `Deaths`, `Infant deaths` (latest year each).
2. Note, verbatim: `These are births and deaths registered with PSA. Some are registered late, so the latest year can still rise.`
3. `ChartWithTable` titled `Births and deaths each year` with two series, 2013 to latest.
4. `DataTable`, sortable, default order by town name, caption `Births and deaths by town, <year>`, columns `Town`, `Births`, `Deaths`, `Infant deaths`, `Maternal deaths`; one `SourceNote`.

**Town page:** a section `h2` `Births and deaths` with `KeyFigure` `Births` and `Deaths` for that town, then verbatim: `Registered births and deaths; the latest year can still rise as late registrations come in.`

A figure with no value shows `PendingNotice`.

- [ ] **Step 1: Failing tests**: the People page has `Births and deaths` after its existing `h2`s (which keep their order); the key figures equal the latest observations with source and year; the chart table has one row per year 2013 to latest with no gap; the town table has six rows in name order and Cabarroguis births equal the imported usual-residence value; a 0 maternal-deaths cell shows `0`; each town page has the section with its own births and deaths; the late-registration sentences appear verbatim; other category pages keep their headings.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Measure `/data-bank/social/`, the other category pages and the town pages before and after.
- [ ] **Step 4: Run** `npm test`, `npm run test:launch`, `npm run typecheck` — PASS. No budget raised; report the before and after weights.
- [ ] **Step 5: Commit** `feat: births and deaths on the People page and town pages`.

### Task 3: Visual check and docs

**Files:**
- Modify: `docs/UPDATING.md`, `README.md`
- Test: none new

- [ ] **Step 1:** Screenshots at 320 and 1280 of `/data-bank/social` and `/towns/diffun` into the scratchpad; read each; fix overlap, overflow, unreadable axis labels or numbers, or table rows a reader cannot find.
- [ ] **Step 2:** Docs for the owner: what `npm run import:openstat` now brings in (the four tables, usual residence, the joining rule, when it stops), and that schools stay pending.
- [ ] **Step 3:** Delete `node_modules/.vitest-cache`; `npm run check:data`, `npm run build`, `npm test`, `npm run test:launch`, `npm run typecheck` — PASS.
- [ ] **Step 4: Commit** `docs: births and deaths`.
