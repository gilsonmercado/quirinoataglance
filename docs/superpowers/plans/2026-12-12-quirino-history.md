# History and culture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a sourced History and culture page, after freeing room on the Sources page.

**Architecture:** Same pattern as the elected leaders feature: a CSV (`data/history.csv`), a small loader/checker (`src/lib/history.ts`) wired into `check:data`, and a static page. Sources get rows in `data/sources.csv`.

**Tech Stack:** Astro 7, TypeScript, Vitest, csv-parse.

**Spec:** docs/superpowers/specs/2026-12-12-quirino-history-design.md

## Global Constraints

- Static site; tokens only for colour; WCAG 2.1 AA; 320 px no sideways scroll; works without JavaScript; plain language.
- Page-weight budgets (gzip) never raised: ordinary 8192 B, chart tier 92160 B.
- The letters "official" (any form) never appear in page text, source names or licence text.
- Every date and claim comes from a source the implementer opened and read; unverifiable entries are left out and reported. Law dates come from the law text, not from summaries.
- Never add dependencies.
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Delete `node_modules/.vitest-cache` before final runs. Commands: `npm test`, `npm run typecheck`, `npm run check:data`, `npm run build`, `npm run test:launch`.

## Review Focus

- A law's date wrong or taken from a secondary page (RA 6394: September 1971 vs February 1972 in one result).
- An entry whose source id is missing or whose source is not shown on /sources/.
- /sources/ still within budget after the new sources are added, with content moved, not lost (links from other pages to `/sources#...` anchors still work).
- Page at 320 px and with JavaScript off; menu at 1280 px.
- Culture text that claims more than its source says, or generalises about indigenous groups.

---

### Task 1: Free room on the Sources page

**Files:**
- Create: `src/pages/credits.astro`
- Modify: `src/pages/sources.astro`, `tests/` for pages that list routes (find with a search for `/sources`), `src/lib/nav.ts`/footer only if a link list needs the new page, `docs/UPDATING.md`

**Interfaces:**
- Produces: a page `/credits/` holding the "Using this site's content" and "Software credits" sections moved verbatim from `sources.astro`; `/sources/` links to it in one plain sentence. `/sources/` has at least 1,500 B gzip spare.

- [ ] **Step 1: Write a failing test** that `/credits/` contains the CC BY 4.0 sentence, the MIT sentence and the four software entries (Leaflet, Chart.js, Pagefind, Astro) with licences, and that `/sources/` links to `/credits/` and no longer contains the Software credits heading; plus a test that `/sources/` gzip size is at most 8192 − 1500 bytes (follow how `budget.test.ts`-style tests measure pages; find it with a search for `8192`).
- [ ] **Step 2: Run** the new test file — expect FAIL.
- [ ] **Step 3: Move** the two sections to `src/pages/credits.astro` (same components, same words; the `sources-checked` style stays on Sources), link it from `/sources/` and from the footer or About page only if existing tests expect all pages to be reachable from a menu or footer.
- [ ] **Step 4: Run** `npm test`, `npm run build`, `npm run test:launch` — expect PASS with no budget number changed.
- [ ] **Step 5: Commit.**

### Task 2: History data, checks and sources

**Files:**
- Create: `data/history.csv`, `src/lib/history.ts`, `tests/history.test.ts`, `tests/fixtures/history/` as needed
- Modify: `data/sources.csv`, `scripts/check-data.ts`, `docs/UPDATING.md`

**Interfaces:**
- Produces: `type HistoryEntry = { kind: "event" | "culture"; date: string; title: string; text: string; source: string }`; `loadHistoryOrEmpty(dir: string): HistoryEntry[]`; `checkHistory(entries: HistoryEntry[], sourceIds: string[]): string[]` returning error messages (empty list = fine): empty field, kind not event/culture, unknown source id, event date not a real YYYY-MM-DD, duplicate title.
- Mirrors `src/lib/officials.ts` (`loadLeadersOrEmpty`, `checkLeaders`) and its wiring in `scripts/check-data.ts`; `check:data` must fail if `data/history.csv` is missing.

- [ ] **Step 1: Write failing tests** in `tests/history.test.ts`: `checkHistory` returns an error for each of: empty text, kind "other", unknown source, event date "1966-02-30", duplicate title; and returns `[]` for a valid pair of entries.
- [ ] **Step 2: Run** `npx vitest run tests/history.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `src/lib/history.ts` and wire `checkHistory` into `scripts/check-data.ts` (errors when the file is missing).
- [ ] **Step 4: Fill `data/history.csv`** by opening the sources: events RA 4734 (18 June 1966), RA 5554 (21 June 1969), RA 6394 (check the date in the law text; the site expects 10 September 1971), BP 345 (25 February 1983); culture entries Panagdadapun Festival, Bugkalot-Ilongot Day, Paskuhan sa Quirino. Titles and texts are short, plain, only what the source says. Add one `data/sources.csv` row per source actually used (name, URL of the page opened, licence per Global Constraints, short_name). Report any entry left out and why, and any date that disagreed between sources.
- [ ] **Step 5: Run** `npm run check:data` and `npm test` — expect PASS; document the file in `docs/UPDATING.md` (columns, how to add an entry, what `check:data` stops on) and commit.

### Task 3: History and culture page

**Files:**
- Create: `src/pages/history.astro`, `tests/history-page.test.ts`
- Modify: `src/lib/nav.ts` or `src/config/site.ts` (menu entry), `src/pages/sources.astro` (history sources say "Used on the History and culture page."), `docs/UPDATING.md`, `README.md` if it lists pages

**Interfaces:**
- Consumes: `loadHistoryOrEmpty`, `HistoryEntry` (Task 2); `SourceNote` or a plain source line per entry; `defaultDir`, `loadData`.

- [ ] **Step 1: Write failing tests**: the built page lists the four events in date order with their dates formatted for people (e.g. "18 June 1966"), each with a linked source name; has a culture list with the three entries; shows no text matching `/official/i`; /history/ lists every source used by history.csv with licence; /sources/ does not list a history-only source and links to /history/ for them.
- [ ] **Step 2: Run** the test file — expect FAIL.
- [ ] **Step 3: Implement** the page (banner, "How Quirino became a province" timeline as an ordered list, "Celebrations and culture" list, a plain note that the culture entries are from news reports and may have changed, links to each source), the menu entry (check the 1280 px header with the existing launch tests; put it under an existing dropdown if needed), and search indexing (as other pages). RULING (Sources page is only ~330 B under budget after Task 1): sources used only by `data/history.csv` (no figures) are NOT listed on /sources/; they are listed on the History page itself in a short "Sources for this page" list (name linked to its URL, and licence), and /sources/ gets one plain sentence saying the History and culture sources are listed on that page. /sources/ must not grow past its current size; a test pins that /sources/ does not list a history-only source and that /history/ does.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run check:data`, `npm run build`, `npm run test:launch` (rerun once on a network-suspended error) — expect all PASS with no budget changed.
- [ ] **Step 5: Update** docs and commit.
