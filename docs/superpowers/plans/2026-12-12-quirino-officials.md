# Quirino at a Glance — Elected leaders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the province's governor, vice governor and representative and each town's mayor and vice mayor, with source and date, on a new Government page and on the town pages, from one editable spreadsheet-style file.

**Architecture:** A new `data/officials.csv` is read and checked by a small loader (`src/lib/officials.ts`) that `loadData()`/`validate()` call, so `npm run check:data` stops on mistakes. A new page `/government/` and a short section on each town page render it with existing components.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-12-quirino-officials-design.md`

## Global Constraints

- Static site; no new dependencies; colour literals only in `src/styles/tokens.css`; WCAG 2.1 AA; no sideways scroll at 320 px; works without JavaScript.
- Page-weight budgets are not raised: ordinary 8 KB, town 8.5 KB (`/towns/` only), atlas 70 KB, chart 90 KB (town pages are in this tier).
- The letters "official" (so also "officials", "unofficial") must not appear in any page's text: say "elected leaders" and "early election results". Tests reject them.
- Every name shows its source and the date of the results. Tables are view-only.
- Local government income, expenditure and income class stay "Data pending". No votes, percentages or voter counts.
- The names in the file are taken from the spec's table, **as given there**; do not change, add or "correct" any name. The owner checks them before anything goes live.
- Commit messages end with the attribution line given in the dispatch.

### UI checklist (page tasks carry it)

1. `Base.astro`; one `h1` from `PageBanner`; sections `h2`.
2. Semantic tokens only; shared patterns (`.figures`, `.intro`, `.notes`) live in Base; do not add to shared CSS.
3. Tables: `DataTable`; missing: `PendingNotice`; credits: `SourceNote` (or the pattern it uses).
4. Visible focus ring.

## Review Focus

1. Province offices attached to a town (or town offices to the province), or a town missing its mayor or vice mayor, must stop `check:data` with a clear message.
2. A name or party containing a comma, quote or accent (for example "Jr.", "Peña") must survive the CSV round trip and display correctly.
3. A date or source that is blank or invalid must stop `check:data`, never show as "undefined" on a page.
4. The Government page and town pages must stay inside their page-weight tiers; the Data Bank Government page has only about 198 B spare.
5. The page must not use the letters "official" anywhere, including in the generic notes or glossary.

---

### Task 1: The data file, its checks and its sources

**Files:**
- Create: `data/officials.csv`, `src/lib/officials.ts`, `tests/officials.test.ts`
- Modify: `src/lib/data.ts` (call the loader and its validation from `loadData`/`validate`, same pattern as the other files), `data/sources.csv` (new rows), `data/indicators.csv` (remove `governor_text`, `vice_governor_text`, `legislative_district_text`; keep `capital_text` unless the pending report shows it is shown elsewhere), test fixtures under `tests/fixtures/` only where the loader needs a fixture, `scripts/report-pending.ts` and `src/config/shown.ts` only if needed to keep them truthful

**Interfaces:**
- `data/officials.csv` columns: `place,office,name,party,source,as_of`. Offices: `governor`, `vice-governor`, `representative` (only place `quirino`); `mayor`, `vice-mayor` (only the six towns `aglipay, cabarroguis, diffun, maddela, nagtipunan, saguday`). `as_of` is `YYYY-MM-DD`.
- `export type Leader = { place: string; office: string; name: string; party: string; source: string; as_of: string }`
- `export function loadLeaders(dir: string): Leader[]` — parses the file (`csv-parse`, as the other loaders do; keep UTF-8 and BOM handling).
- `export function checkLeaders(leaders: Leader[], placeIds: Set<string>, townIds: string[], sourceIds: Set<string>): string[]` — returns error messages (empty when fine): unknown place; unknown source; office not allowed for that place; empty name; empty or invalid `as_of`; a town without both `mayor` and `vice-mayor`; the province without `governor` and `vice-governor`; two rows for the same place and office.
- `export function leaderOf(leaders: Leader[], place: string, office: string): Leader | undefined`.
- Sources (rows in `data/sources.csv`, `short_name` one line, under 60 characters, licence column filled as the other rows do): `rappler-2025-quirino` for the province, mayor and vice mayor rows — name in plain words, e.g. "Rappler, 2025 local election results for Quirino, early results from the COMELEC media server (15 May 2025)", url `https://ph.rappler.com/elections/2025/local-race/quirino`; licence "No licence stated; attributed to Rappler". The names must not contain the letters "official".
- Data rows, all with `as_of` `2026-12-12`: values exactly as in the spec's table and Source section: governor Dakila Cua (PFP), vice governor Jojo Vaquilar (PFP), representative Midy Cua (LAKAS); the six mayors and vice mayors with their parties (Maddela vice mayor Junjun Salvador is IND).

- [ ] **Step 1: Failing tests** (`tests/officials.test.ts`, inline fixtures): `checkLeaders` returns an error for each of: unknown place; unknown source; `mayor` on `quirino`; `governor` on a town; blank name; `as_of` "tomorrow"; a town with only a mayor; the province without a vice governor; a duplicate place+office; and returns `[]` for a complete valid set. `loadLeaders` keeps `Peña, Jr.` (comma, accent) in a quoted field intact. A test on the real `data/` folder: 3 province rows and 12 town rows, every row valid, no name or party contains "official".
- [ ] **Step 2: Run** `npx vitest run tests/officials.test.ts` — FAIL.
- [ ] **Step 3: Implement**; add the data rows and sources; wire `loadData()`/`validate()`; remove the three pending indicators (and their glossary rows only if nothing else uses them).
- [ ] **Step 4:** `npm run check:data`, `npm test`, `npm run typecheck` — PASS. Existing pages still build.
- [ ] **Step 5: Commit** `feat: data file for elected leaders, with checks`.

### Task 2: The Government page, the town sections and docs

**Files:**
- Create: `src/pages/government.astro`, `src/components/LeadersTable.astro` only if two pages share markup
- Modify: `src/pages/towns/[town].astro`, `src/lib/nav.ts` (menu entry), `src/components/CategoryList.astro` or `src/pages/data-bank/[category].astro` (a one-line link from the Data Bank Government page only if it fits its budget), `docs/UPDATING.md`, `README.md`
- Test: `tests/pages.test.ts`, `tests/launch/budget.test.ts` is read, not edited (never raise a budget)

**Page content** (`h2` headings verbatim, in order) on `/government/`, banner `PageBanner` title `Government`, lede `Who leads the province and its six towns.`:
1. `Province`: `DataTable` with columns `Office`, `Name`, `Party`; rows Governor, Vice governor, Representative.
2. `Towns`: `DataTable` with columns `Town`, `Mayor`, `Vice mayor` (party in brackets after each name), six rows in town-name order, sortable.
3. `About these names`: the note, verbatim: `Elected 12 May 2025. Names come from early election results (15 May 2025), not from a list of those proclaimed. Check with the town hall.` followed by the source credit (source name, `as_of` date, licence).
4. `Local government money`: `PendingNotice` for income, expenditure and income class (the same three pending indicators the Economy page lists).

Town page: a section `h2` `Local government` after the existing sections with `Mayor` and `Vice mayor` (name and party), and the same note sentence.

- [ ] **Step 1: Failing tests**: the built `/government/` has the four `h2` in that order; the province table shows Dakila Cua, Jojo Vaquilar, Midy Cua; the towns table has six rows in name order with the mayors from `data/officials.csv` (read from the data, not retyped); the note sentence is verbatim; no page's text contains /official/i; each town page has its own mayor and vice mayor and the note; the page and the menu link resolve; a build with an empty officials file shows `PendingNotice` rather than crashing.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Measure `/government/`, `/data-bank/institutional/`, `/towns/` and the six town pages before and after. If the Data Bank Government page cannot take the link within its budget, link from the Data Bank overview or the menu instead.
- [ ] **Step 4: Run** `npm test`, `npm run test:launch`, `npm run typecheck` — PASS; no budget raised; report the before/after weights.
- [ ] **Step 5:** Screenshots at 320 and 1280 of `/government/` and `/towns/diffun/` into the scratchpad; read each; fix overlap, overflow or unreadable tables. Docs: how to edit `data/officials.csv` after an election (columns, allowed offices, what `check:data` stops on, to change the `as_of` date and source), and that income, expenditure, income class and voters stay pending. Delete `node_modules/.vitest-cache`; `npm run check:data`, `npm run build`, `npm test`, `npm run test:launch`, `npm run typecheck` — PASS.
- [ ] **Step 6: Commit** `feat: government page and town leaders, with docs`.
