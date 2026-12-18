# Plain-English Rewrite (People, Places, Land) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite all text this site writes on the People, Places and Land tabs in ASD-STE100, add the automatic text checks to all four province tabs, and make the Sources page credit geoBoundaries for the map outlines.

**Architecture:** The Economy tab's text checks move to `tests/setup/ste.ts` as shared helpers. Each tab's test file then runs them on its built page. Each task rewrites the wording of one page: the page file, the components and `src/lib` helpers that write its sentences, and the site's own notes in the `sources.csv` and `glossary.csv` rows it uses. No figure, source or layout changes.

**Tech Stack:** Astro 7 static site, TypeScript, Vitest + jsdom on the built `dist`, `dist-fixture` and `dist-pending` sites, Playwright launch tests.

**Spec:** `docs/superpowers/specs/2026-12-18-ste-rewrite-design.md`

## Global Constraints

- ASD-STE100 (CLAUDE.md): descriptive sentences 25 words or fewer, instructions 20 or fewer, one topic per sentence, active voice, simple verb tenses, no phrasal verbs, approved words with one meaning, the same term for the same thing every time, abbreviations explained at first use, paragraphs of 6 sentences or fewer. Names, titles, quoted source titles and units are not changed.
- Only wording changes. No figure, year, source id, credit, link, licence, section or layout changes. Every caveat stays, for example "not checked by this site", household population versus total population, and why two river lengths differ.
- Never copy wording from scene.ph. The word "official" never appears in page text.
- Page-size limits are not raised: People 15,360 B, Places 14,848 B, Land 13,824 B, Sources 12,288 B, glossary 8,192 B (gzip, `npm run test:launch`). If a page goes over, stop and report BLOCKED. Do not change any budget.
- `npm run check:data` prints "Data OK". `npm run typecheck` is clean. `npm test` passes.
- `data/sources.csv` and `data/glossary.csv` keep one line-ending style per file, the style each has now.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A shorter sentence drops a caveat or changes a claim. The reviewer compares old and new text sentence by sentence, using the diff.
2. Text that only appears on the pending or fixture build, such as "Data pending" messages and empty-data branches. The checks run on all three roots, so the pending branches get checked too.
3. A shared component, such as HazardsBox, KeyFigure or PendingNotice, also renders on town pages or the Government page. Rewording it changes those pages. Existing tests that assert the old wording must be updated, never deleted.
4. A test elsewhere asserts an exact old sentence, for example in people-tab, places-page or land-features tests. Update the assertion to the new sentence and keep what it checks.
5. A source row's site note grows past its budget on /sources/. Run `npm run test:launch` budget tests, or the budget test file alone, after each task.

---

### Task 1: Shared checks, the People tab, and the geoBoundaries line

**Files:**
- Modify: `tests/setup/ste.ts`, `tests/economy-tab.test.ts`, `tests/people-tab.test.ts`
- Create: `tests/ste-data.test.ts`
- Modify: `src/pages/data-bank/people.astro`, and the components and `src/lib` helpers that write People sentences (find them from the built page text)
- Modify: `data/sources.csv` (site notes in the rows People cites, including `psa-openstat-births`, `psa-openstat-deaths` and `psa-openstat-household-pop`), `data/glossary.csv` (rows with a phrasal verb: `age_under15`, `age_15_64`, `age_65plus`, `household_population`)
- Modify: `src/pages/sources.astro`, plus its test (find the existing Sources page test with `grep -l "Not used for figures" tests`)

**Interfaces:**
- Produces, in `tests/setup/ste.ts`:
  - `PHRASAL: string[]` (exists)
  - `squash(s: string | null | undefined): string`
  - `docOf(root: string, path: string): Document`
  - `steBlocks(d: Document, opts?: { skipRefs?: boolean }): string[]`. It returns the text of `main p, main li, main caption, main th, main td, main h1, main h2, main h3, main figcaption`. With `skipRefs: true` it leaves out elements inside `ol.refs`.
  - `steSentences(block: string): string[]` splits on `(?<=[.!?])\s+`.
  - `longSentences(blocks: string[], max = 25): string[]`
  - `phrasalHits(text: string): string[]`
  - `steTabSuite(path: string): void`. It registers, for each root in `["dist", "dist-fixture", "dist-pending"]`: "no sentence has more than 25 words" on `steBlocks(doc, { skipRefs: true })`, and "no phrasal verb and no FY" on `steBlocks(doc)` (whole page).
- Tasks 2 and 3 call `steTabSuite("data-bank/places")` and `steTabSuite("data-bank/land")`.

- [ ] **Step 1: Write the failing tests**
  - `tests/setup/ste.ts`: add the helpers above. `economy-tab.test.ts` replaces its own `blocks`, `sentences`, `docOf` and `squash` STE parts with `steTabSuite("data-bank/economy")`. Keep its PSA, PHP, metric-ton and GDP tests and its self check.
  - `tests/people-tab.test.ts`: add `steTabSuite("data-bank/people")`.
  - `tests/ste-data.test.ts`: "every sources.csv name and every glossary definition has no listed phrasal verb and no FY". It loads both files with the project's loaders, and the expected result is `[]` of `"<id>: <hit>"` strings. Self check: `phrasalHits("This site leaves out the year")` equals `["leaves out"]`.
  - Sources page test: the geoBoundaries entry (`li#geoboundaries-phl-adm3`) contains "Supplies the map outlines on this site." and not "Not used for figures."

- [ ] **Step 2: Run and see them fail**
  Run `npm test -- people-tab ste-data`. Expected: People length and phrasal failures, ste-data failures for the births, deaths, household-pop and glossary rows, and a Sources geoBoundaries failure. Economy still passes.

- [ ] **Step 3: Rewrite the People text and fix the Sources line**
  - Rewrite every sentence this site writes for People in ASD-STE100 (Global Constraints). This includes the lede, notes, captions, table headers, pending messages and the site notes inside the People source rows. Example: "Growth a year is worked out by this site from the counts and census dates." becomes "This site calculates the growth each year from the counts and the census dates." Example: "This site leaves out the year still under way" becomes "This site does not show the current year".
  - In a `sources.csv` name, the quoted source title stays word for word. Rewrite only the site's own notes after it. Split a long note into short sentences.
  - Glossary rows: replace the phrasal verb without making the definition longer, for example "does not include". The glossary page has about 50 bytes spare.
  - `src/pages/sources.astro`: a source with no figures that is the map-outline source (`geoboundaries-phl-adm3`) shows "Supplies the map outlines on this site." Every other source keeps the current text. Use a small id set (`MAP_OUTLINE_SOURCES`) with a comment.

- [ ] **Step 4: Run all checks**
  `npm run check:data` prints "Data OK". `npm run typecheck` is clean. `npm test` passes. Then run the budget test file (`npx vitest run --config <the launch config> tests/launch/budget.test.ts`). People, Sources and glossary stay within their limits. Record the three gzip sizes in your report.

- [ ] **Step 5: Commit**
  `git commit -m "People tab text in ASD-STE100; shared text checks; geoBoundaries credit"` with the trailer.

### Task 2: The Places tab

**Files:**
- Modify: `src/pages/data-bank/places.astro`, and the components and `src/lib` helpers that write Places sentences
- Modify: `data/sources.csv` (site notes in rows Places cites, such as the land-area row and the scene.ph OpenStreetMap counts row)
- Modify: `tests/places-tab.test.ts`, and any test that asserts an old Places sentence

**Interfaces:**
- Consumes: `steTabSuite(path)` from Task 1, in `tests/setup/ste.ts`.

- [ ] **Step 1: Failing test.** Add `steTabSuite("data-bank/places")` to `tests/places-tab.test.ts`. Run `npm test -- places-tab`. Expected: length failures, for example the sentence that starts "PSA OpenSTAT, Population, Land Area" if it is outside `ol.refs`. Passive sentences do not fail the test, but they must still be rewritten.
- [ ] **Step 2: Rewrite.** Rewrite every Places sentence this site writes, following the Global Constraints. Examples: "Each name is followed by its town." becomes "The town follows each name." "They show what is mapped, so some places may be missing or counted twice." becomes "The counts show only mapped places. Some places can be missing or counted two times." Keep the "not checked by this site" marks.
- [ ] **Step 3: Run all checks.** check:data, typecheck, `npm test`, and the budget test file. Places, Sources and town pages (if a shared component changed) stay within limits. Report the sizes.
- [ ] **Step 4: Commit.** `git commit -m "Places tab text in ASD-STE100"` with the trailer.

### Task 3: The Land tab

**Files:**
- Modify: `src/pages/data-bank/land.astro`, `src/lib/land.ts` (sentence helpers such as `basinSentence`, `climateSentence` and `peakHeightSources`), `src/components/HazardsBox.astro` if Land uses it
- Modify: `data/sources.csv` (site notes in rows Land cites, such as `scene-land-2026`, `scene-land-2026-other` and the land-area row)
- Modify: `tests/land-tab.test.ts`, `tests/land-features.test.ts`, and any test that asserts an old Land or HazardsBox sentence
- Modify: `docs/UPDATING.md`: one line in its STE section saying that all four province tabs now have the automatic text checks

**Interfaces:**
- Consumes: `steTabSuite(path)` from Task 1.

- [ ] **Step 1: Failing test.** Add `steTabSuite("data-bank/land")` to `tests/land-tab.test.ts`. Run `npm test -- land-tab`. Expected: length failures, for example the Cagayan River sentence (26 words) and the hazards sentence (28 words).
- [ ] **Step 2: Rewrite.** Rewrite every Land sentence this site writes, following the Global Constraints. The Cagayan sentence keeps both lengths, both credits, and the reason they differ, split into two sentences. The PeakVisor and scene.ph credits stay tied to their source ids. Example: "Heights are worked out from the satellite elevation model with this site's simplified town outlines." becomes "This site calculates the heights from the satellite elevation model and its simplified town outlines."
- [ ] **Step 3: Run all checks.** check:data, typecheck, `npm test`, and the budget test file. Land, Sources and town pages stay within limits. Report the sizes.
- [ ] **Step 4: Commit.** `git commit -m "Land tab text in ASD-STE100"` with the trailer.
