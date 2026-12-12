# Quirino at a Glance — History and culture (Stage 3, part 5)

## Intent and why
The owner wants an open site with all the data about Quirino. The last Stage 3 part is a short History and culture page: how the province came to be, and its main yearly celebrations. Agreed with the owner on 12 December 2026: dates taken from the laws themselves, culture kept short and plain, each item credited to its source, text only (photos are stage 4).

## What the research found (12 December 2026)
- 18 June 1966: Republic Act 4734 made Quirino a sub-province of Nueva Vizcaya (Diffun, Saguday, Aglipay, Maddela).
- 21 June 1969: Republic Act 5554 created Cabarroguis (now the capital), from parts of Diffun, Saguday and Aglipay.
- 10 September 1971: Republic Act 6394 made Quirino a regular province (the date the yearly festival marks). One search result said February 1972: the builder must check against the law text and use the law's date.
- 25 February 1983: Batas Pambansa 345 created Nagtipunan.
- Culture, from news reports: Panagdadapun Festival (founding anniversary, about 10 September; the name is Ilocano for "gathering"), Bugkalot-Ilongot Day (23 July, Landingan, Nagtipunan, first held 2022, tied to the ancestral domain title), Paskuhan sa Quirino (Christmas festival with tribal exhibits, 10th edition December 2022). Names: Bugkalot in Quirino, Ilongot outside.

## Goals
1. A page `/history/` with a short timeline (the four laws, newest last) and a short culture list, every entry with its source, shown as plain text and readable without JavaScript.
2. Every date comes from a source the builder opened and read (law text for laws; the cited article for culture). An entry the builder cannot verify is left out and reported.
3. The page is in the menu, in search, and in the sitemap, without breaking the 1280 px header.
4. Free room on the Sources page first (it has 7 B of its 8192 B budget spare) so new sources can be added.

## Non-goals
Photos, long essays, pre-1966 history, population history, a map, maps of ancestral domains, language or religion statistics, tourism listings, anything without a named source.

## Anti-goals
- A date copied from Wikipedia or a summary instead of the law.
- Culture claims in the site's own voice with no source (every culture line says who reported it).
- Contested or sensitive wording about indigenous peoples: use the names the sources use, state only what they state, no generalisations about "the tribes".

## Rules settled before planning (designer's calls)
1. **Data file.** `data/history.csv`, columns `kind,date,title,text,source` (kind = `event` or `culture`; `date` is `YYYY-MM-DD` for events and free text such as `Every 10 September` or `23 July` for culture; `text` one or two short plain sentences; `source` an id in `sources.csv`). Loaded and checked like `data/officials.csv` (missing file, empty field, unknown source, bad event date, duplicate title stop `check:data`).
2. **Sources.** One row per law in `data/sources.csv` (Senate or Supreme Court e-library pages the builder opened) and one per news article, with the page name and URL. Licence column: what the site states, else "No licence stated; attributed to <publisher>". Never use the word "official" in any source name or text (so not "Official Gazette"). The text of a law is a public document; quote no more than one sentence.
3. **Menu.** Put "History and culture" where it fits the 1280 px header (a group item, like "Elected leaders"); the builder verifies with the existing launch tests.
4. **Sources page room.** Move content, never delete it: for example the Software credits and "Using this site's content" sections can move to their own page (`/credits/`) linked from the Sources page, keeping every word. Result must leave at least 1,500 B of gzip spare on `/sources/`. Budgets are never raised.
5. **History sources on the Sources page** say "Used on the History and culture page." in place of "Not used for figures." (builder's wording, plain).
6. **Page size.** Ordinary tier (8192 B gzip); never raised.

## Constraints
Static site; tokens only for colour; WCAG 2.1 AA; works at 320 px, no sideways scroll; works without JavaScript; letters "official" never appear in page text; plain language; independent-project disclaimer unchanged; no provincial seal.

## Left to the builder
Exact wording of titles/texts (kept short, plain, only what the source says), CSS of the timeline (a simple list is fine), the new `/credits/` page's design, test details.
