# Quirino at a Glance — Province tabs, People first (Stage 5)

## Intent and why

The owner wants the site to carry **every fact a student needs** about Quirino province, at least the range of facts shown on scene.ph's Quirino page (https://scene.ph/atlas/quirino), presented the way that page does: a row of section tabs, compact figure cards, ranking bars, an age pyramid and tables with numbered source marks. The owner said the reason is "the extra facts it has", and that it should have "everything a student needs". The look is ours: white background, orange as the main colour, green as the accent (the owner's words: "orange, white and accent green").

Users: students writing about Quirino, residents and the provincial planning office. The owner is non-technical and the only person who updates the site.

## What the owner decided (13 December 2026)

1. **Data:** facts that scene.ph shows may be used, but **every number is verified against its original source** (PSA, COMELEC, OpenStreetMap, DENR/LMB, PAGASA, Copernicus, laws on lawphil) before it goes up. **The wording is ours**, never copied.
2. **Layout:** not one long page. **Each tab is its own page**, with the tab bar on every one.
3. **Order of work (approach 1):** one tab at a time, each finished, reviewed by the owner and put live before the next. People first, then Places, Land, Nearby and the rest.
4. Leave out scene's own films, "Old pictures" and "What is on" listings, and the 1955 old map for now.

## Approaches considered

1. **One tab at a time, each live before the next (chosen).** The extra facts reach students soonest, and the new look is judged on one real page before it spreads. Cost: for a while the tab pages and the older pages look a little different.
2. New look everywhere first, new facts after. Rejected: students wait longest for the facts the owner cares about.
3. All facts first, then build all tabs at once. Rejected: nothing visible for a long time, and one hard source holds up everything.

## Constraints (standing project rules)

- Static Astro site, no server. Tables and charts are **view-only**: no download links, no CSV/JSON offered to visitors.
- Every figure shows its source, year and licence. Figures come from `data/*.csv` (imported or entered with a source row), never typed into page code.
- The word "official" never appears in page text (tests enforce this). Say "the government's own" or similar.
- Plain language.
- **scene.ph:** its terms allow reading, linking to and sharing pages but forbid copying the site "in bulk". We read the Quirino page one tab at a time, only to list which facts exist and which original source each comes from. No scripted crawling of scene.ph, no copying of its text, and its numbers are never the source we cite.
- Page-weight budgets (gzip, HTML + CSS + JS) in `tests/launch/budget.test.ts`: ordinary 8 KB, town 8.5 KB, home 10 KB, atlas 70 KB, chart 90 KB. **No budget is raised or added without asking the owner.**
- Image, accessibility (axe) and link checks in the launch tests must keep passing.

## The tabs (whole project)

All tabs live under the existing Data Bank address, so the header's "Data Bank" button and the home page's "Explore the Data Bank" button keep working:

| Tab | Address | Until rebuilt, the tab links to |
|---|---|---|
| Overview | `/data-bank/` | the current Data Bank index |
| People | `/data-bank/people/` | (built in increment 1) |
| Places | `/data-bank/places/` | `/data-bank/infrastructure` |
| Land | `/data-bank/land/` | `/data-bank/environmental` |
| Economy | `/data-bank/economy/` | `/data-bank/economic` |
| Government | `/data-bank/government/` | `/government` |
| History | `/data-bank/history/` | `/history` |
| Nearby | `/data-bank/nearby/` | not shown until built |
| Sources | `/data-bank/sources/` | `/sources` |

When a tab is rebuilt, the old address it replaces forwards to it (for example `/data-bank/social` and `/data-bank/other` → `/data-bank/people/`), so no outside link breaks. How the forwarding is done (Astro `redirects` or `vercel.json`) is the builder's call; it must be tested.

Facts per tab come from the inventory in **Appendix A**. Each later tab gets its own short design addendum before it is planned.

## Increment 1: the tab bar, the new look and the People tab

### Goals

1. **Tab bar** (new component) on every tab page, directly under the page banner: a list of links in the order above, the current tab marked with `aria-current="page"` and an orange underline; on narrow screens it scrolls sideways (no JavaScript, no wrapping into many rows). Tabs not yet built link to the pages in the table above. The tab bar appears only on tab pages, not on town, atlas, home or reference pages.
2. **The new look on tab pages** using the existing colour tokens: white page, orange (`--color-brand`, accent scale) for headings, Quirino's own bars and the current tab; **green** (the existing `--color-primary-*` scale) as the accent for comparison bars, the "men" side of the pyramid or similar, and small highlights; cards with a thin border and rounded corners like the existing `.entries` cards. Any new colour pairing must pass the axe contrast check. Dark mode is not offered (tokens.css says light theme only).
3. **People tab** (`/data-bank/people/`), in this order, every block with its source:
   1. Lead sentence: population in the 2024 census and change since 2010.
   2. **Population at each census, 1939–2024**: a line chart (an inline SVG drawn at build time, no chart library) and a table with Census, Date counted, Population, Growth a year since the census before, Households, People per household. Counts before 2000 are "as the province was then"; say so once, in plain words.
   3. **Rank in Cagayan Valley, 2024**: bars for the five provinces, Quirino in orange, others in green, plus the rank and share sentence ("4th of 5, about 6 of every 100 people").
   4. **Rank among all provinces of the Philippines, 2024** (scene says 74th of 83): the builder checks what PSA counts as a province in that table and states it next to the rank.
   5. **Of every 100 people, by town, 2024**: one bar split into the six towns, with a list of town, people per 100 and count. Each segment needs a visible label or legend entry so colour is not the only cue.
   6. **Age and sex, 2024**: the three broad groups (children under 15, working age 15–64, 65 and over) as one split bar with numbers; an **age pyramid** of 18 five-year bands, men one side and women the other; a table Age / People / Men / Women. Say that these count people living in households.
   7. **Registered voters, 2025 elections**: total, men and women, and voters by five age bands with men and women, as bars plus a table. Say plainly that this is the voters' list, not the population, as of the list's date.
   8. **Households, 2015–2024**: table Census / People in households / Households / People per household.
   9. **Sources for this tab**: a numbered list at the bottom; each figure block carries small numbered marks (`[1]`, `[2]`) linking to its entry. Numbers are per tab, in order of first use.
4. Every chart has a table with the same numbers (the site's existing rule), and charts are hidden from screen readers when the table carries the numbers.
5. `/data-bank/social` and `/data-bank/other` forward to `/data-bank/people/`. The Data Bank index (Overview) keeps listing categories until the Overview tab is rebuilt, but its "People" entry points to the new tab. Header menu entries that pointed to `/data-bank/social` point to `/data-bank/people/`.
6. **Nothing disappears** (designer's call). Everything the Social and Other pages show today moves onto the People tab: the births and deaths section (`VitalSections`), every other indicator of those two categories (including any still "Data pending"), and registered voters. The Public places (`infrastructure`) page is untouched and is where the Places tab links until Places is rebuilt.
7. **No dead ends** (designer's call). The tab bar also appears on every page a tab links to before it is rebuilt: the Data Bank index, the Economy, Land and climate and Public places category pages, `/government`, `/history` and `/sources`. The current tab is marked on those too. If adding the bar pushes any of them over its budget, the builder stops and the owner is asked.

### Verifying each new number

For every new figure the builder:

1. gets it from the **original source** named in Appendix A (import script where the source is a table or API; otherwise entered in `data/observations.csv` with a full source row in `data/sources.csv` saying where in the document it is);
2. compares it with the scene.ph figure in Appendix A;
3. records the result in a committed check file, `docs/checks/people-tab.md`: figure, our value, scene's value, source and where in it, and "match" or "differs".

If a value **differs**, that figure alone is held back (shown as "Data pending") and the rest of the tab goes ahead. The builder reports both values with the source page at the owner's review. If the original source **cannot be reached**, the figure is shown as "Data pending" (the site's existing pattern), never taken from scene.ph. A hand-entered row in `data/observations.csv` with a document reference (table and page) is acceptable for any source that is a PDF, a scan or a script-driven page.

**Which source counts for census years** (designer's call): 1939–2007 from PSA's "Population Enumerated in Various Censuses, 1903 to 2007"; 2010, 2015, 2020 and 2024 from that year's PSA census release (the values already in `data/` stay unless the release shows otherwise). Where two PSA publications give the same year, the later publication wins and both are noted in the check file. Total population (e.g. 2015 = 188,991) and household population (e.g. 2015 = 188,724) are different measures, both correct: the census table uses total population and the households table uses household population, each labelled. "Up 19.3% from 2010" is 210,841 against 2010's 176,786 (19.26%).

**Done for this increment** (designer's call): built, all checks green, the check file written, screenshots of the tab at desktop and phone width, then the owner's review. Going live is the owner's usual "1 and push".

### PSA licence

scene.ph links PSA's terms of use (`https://psa.gov.ph/terms-of-use`) as an open licence (CC BY). Our sources currently say "No licence stated by PSA". The builder reads PSA's terms page and quotes it. If it grants an open licence to the statistics we use, report it to the owner with the quote; correcting every PSA source row is a separate small change the owner approves.

### Non-goals (increment 1)

Rebuilding the other tabs; town pages with tabs; barangay rankings; the Overview tab; downloads of any kind; printing styles; a dark theme.

### Anti-goals

- A number on our site that was only ever seen on scene.ph.
- Text that reads like scene's text.
- Census counts before 2000 presented as if on today's borders.
- Mixing registered voters with population (different counts, different dates).
- Colour as the only way to tell pyramid sides, towns or provinces apart.
- A page that breaks its size budget without the owner agreeing.

### Page size

The People tab has long tables and SVG charts but **no chart library**, and must not carry the `data-chart` marker that puts a page in the 90 KB chart tier. **The owner approved (13 December 2026) a "tab" budget for tab pages of at most 20 KB gzip.** The builder measures the People tab once built and sets the tab budget just above the measured size (rounded up to the next half kilobyte), never above 20 KB; the comment in `budget.test.ts` records the owner's approval, the date and the measured size, as was done for the home page. If the tab would exceed 20 KB, the builder stops and the owner is asked. Pages that only gain the tab bar (point 7) keep their current tier.

## Left to the builder

Component names and split; how census years and the age-sex bands are stored (indicator ids such as `pop_age_00_04_male`, or a small dedicated CSV, as long as `check:data` validates it); whether other provinces are added to `places.csv` as type `province_other` or similar (no pages are generated for them); SVG chart drawing; the exact green and orange steps, within contrast rules; the forwarding mechanism.

## Appendix A — scene.ph Quirino inventory (read 13 December 2026)

Used only as a checklist of facts and original sources. Numbers in brackets are scene's own reference numbers.

**People:** population 210,841 (2024 census, as of 1 July 2024), up 19.3% from 2010. Census line 1939–2024, 14 points, 3,923 (1939) to 210,841, sources PSA 2024 growth table, PSA 2015 census tables, PSA 2020 census tables and PSA "Population Enumerated in Various Censuses, 1903 to 2007" (archive.org: PhilippinesCensusofPopulationLGUs19032007). Census table rows include 2024 = 210,841, 0.81%/yr, 53,373 households, 3.9; 2000 = 148,575, 2.71%; 1960 = 24,266; 1948 = 2,520; 1939 = 3,923. Cagayan Valley 2024: Isabela 1,733,048; Cagayan 1,284,676; Nueva Vizcaya 530,106; Quirino 210,841; Batanes 18,937; Quirino 4th of 5, 5.58%. Rank among provinces: 74th of 83. Per 100 people by town: Diffun 28, Maddela 20, Cabarroguis 16, Aglipay 15, Nagtipunan 13, Saguday 8. Age 2024 (PSA age groups): under 15 26.2%, 15–64 66.9%, 65+ 6.9%; men 108,457, women 102,159 (household population); 18 bands, e.g. under 5 = 15,969 (8,301 men, 7,668 women); 10–14 = 20,766 (10,825 / 9,941). Households: 2024 210,616 in households, 53,373, 3.9; 2020 203,530, 49,546, 4.1; 2015 188,724, 43,506, 4.3. Registered voters (COMELEC 2025 NLE statistics, list of 23 January 2025): 130,307; 67,618 men, 62,689 women; 18–24 21,778; 25–34 30,623; 35–49 36,363 (19,934 / 16,429); 50–59 18,935; 60+ 22,608.

**Places:** town map coloured by places, people, density or growth; town table (Diffun 58,254, 27.63%, 0.91%/yr 2020–2024, 323.28 km²); rankings of barangays and towns; OpenStreetMap counts (30 Sep 2026): government offices 84, hospitals and health centres 15, schools 186, places of worship 22, markets 5, stations and terminals 5, parks 1.

**Land:** 3,139.48 km² (LMB 2019 masterlist); centre point 16.27661° N, 121.65459° E; heights 78 / 561 / 1,767 m (Copernicus DEM); inland; rivers 15 (OSM), e.g. Cagayan River 102.3 of 521.5 km, Dumatata 47.6 km, Addalam 39.9 of 84.6 km; peaks 6, e.g. Mount Dialanese 1,808 m, Mount Otundo 1,455 m; Casecnan Protected Landscape; Cagayan River Basin; climate Type III (PAGASA map 1951–2010); nearest station Casiguran, 51 km (PAGASA normals 1991–2020).

**Economy:** GDP ₱28.5 billion current prices, 2025 (PSA OpenSTAT 0012A5FPPA0); growth 6.3% (0032A5FPPA2); per person ₱134,518 (0092A5FPPA8); poverty 10.2% in 2023, margin 7.5–12.9%, poverty line ₱29,189 (0041F3DF02A); provincial income ₱2.2 billion FY2025, spending ₱1.4 billion (BLGF); 1st income class (PSGC).

**Government:** capital Cabarroguis; lone legislative district; 3-year terms, at most 3 in a row (RA 7160, 1987 Constitution); governors and vice governors 2001–2028 (COMELEC lists, DILG directory).

**History:** RA 6394 (province, 10 September 1971); RA 4734 (sub-province, 18 June 1966); named after President Elpidio Quirino; timeline of 6 laws 1950–1983 incl. RA 5554 (Cabarroguis, 1969) and BP 345 (Nagtipunan, 1983); Panagdadapun Festival, 10 September.

**Nearby:** Quirino against Cagayan Valley (people 210,841 of 3,777,608; land 3,139.48 of 30,986.61 km²); neighbours Aurora 240,824, Isabela 1,733,048, Nueva Vizcaya 530,106.
