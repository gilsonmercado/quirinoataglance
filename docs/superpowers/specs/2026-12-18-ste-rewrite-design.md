# Plain-English rewrite of the People, Places and Land tabs — design

Approved by the owner on 18 December 2026 ("ok").

## Intent

On 18 December 2026 the owner set a standing rule (CLAUDE.md): every sentence and description on the site is written in ASD-STE100 Simplified Technical English. The Economy tab was written that way. The People, Places and Land tabs were written before the rule. This step rewrites their text so the four province tabs read the same way. It also corrects one wrong line on the Sources page.

## Goals

1. Every sentence that this site writes on /data-bank/people/, /data-bank/places/ and /data-bank/land/ follows ASD-STE100:
   - descriptive sentences of 25 words or fewer, and instructions of 20 or fewer;
   - one topic per sentence and active voice ("This site calculates the growth each year", not "Growth a year is worked out by this site");
   - simple verb tenses and no phrasal verbs ("does not include", not "leaves out");
   - approved words with one meaning, the same term for the same thing, and abbreviations explained at first use;
   - paragraphs of 6 sentences or fewer.
2. This covers text in the page files, in the shared components and `src/lib` helpers that write sentences for these pages (for example HazardsBox and the `land.ts` sentence helpers), and in the site's own notes inside `data/sources.csv` rows that these pages cite.
3. Glossary rows (`data/glossary.csv`) for indicators on these tabs that use a phrasal verb are rewritten. An example is "leaves out people living in institutions".
4. The automatic text checks from the Economy tab run on all four province tabs. A long sentence or a listed phrasal verb then fails `npm test`.
5. The Sources page says that geoBoundaries "Supplies the map outlines on this site." It does not say "Not used for figures." geoBoundaries draws the town outlines on the Atlas, the town maps and the Land tab.

## Non-goals

- No figure, year, source, credit, link or licence changes. Only the wording changes. If a rewrite would change what a sentence claims, keep the claim and change only the words.
- No layout or design changes, and no new sections.
- Other pages are a later step: Home, town pages, Atlas, glossary page text other than goal 3, About, History, Government and Featured places.

## Anti-goals (failure even if the checks pass)

- A sentence that becomes shorter but loses a caveat. Examples: "not checked by this site", "household population, not total population", and "the two lengths differ because of how the river is measured".
- A changed quoted source title. Names, titles, quoted source titles and units are not changed (CLAUDE.md).
- Wording copied from scene.ph.
- The word "official" in page text.

## Constraints

- **Page-size limits stay as they are:** People 15,360 B, Places 14,848 B, Land 13,824 B, Sources 12,288 B and glossary 8,192 B (gzip). If a rewrite pushes a page over its limit, stop and ask the owner. Do not raise the limit. The glossary page has about 50 bytes spare, so its rewrites must not make it longer.
- **Data checks:** `npm run check:data` must still print "Data OK".
- **Line endings:** `data/sources.csv` and `data/glossary.csv` keep their present line endings, one style per file.

## Approaches

- **A. Rewrite each page and add the automatic checks to all four tabs (chosen).** Shared checks stop the old wording from coming back and cost little. A person still reads each page for passive voice and meaning, because the checks cannot see those.
- **B. Rewrite only, with no new checks.** Cheaper now, but the next data update can bring back long sentences without anyone noticing.
- **C. A full STE vocabulary checker (dictionary of approved words).** Too heavy for this site. Its false alarms on names and titles would cost more than they catch.

## Decisions on how (my calls, open to the owner)

- **Order:** one task per page, in this order: People, then Places, then Land. Each task also adds that page to the shared automatic checks, and each gets its own checker. The geoBoundaries line and the shared checks go in the first task.
- **Source titles in the checks:** the length check skips the numbered reference list (`ol.refs`), because each item there starts with a quoted source title. The phrasal-verb check still covers the whole page. A data test checks every `sources.csv` name and every glossary definition for the listed phrasal verbs and "FY". The checker reads the site's own notes in source rows for length by hand.
- **Shared checks:** the Economy test's sentence splitter, block selector and phrasal list move to `tests/setup/ste.ts`. The four tab tests use them from there. The phrasal list grows only when the rewrite finds a new case.

## Left to the builder

- The exact new wording of each sentence, within the rules above.
- Which `src/lib` helpers and components hold sentences for these pages. Find them from the built page text.
