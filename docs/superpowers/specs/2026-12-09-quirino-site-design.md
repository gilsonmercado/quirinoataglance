# Quirino at a Glance: Provincial Data Site — Design

Date: 2026-12-09
Status: ready for approval

## Intent and the why

A static website that presents Quirino province (Cagayan Valley, Philippines) through data: people, towns, land, economy, government, history. It is modelled on two references the user named:

- **Scene.ph Atlas, Quirino page** (https://scene.ph/atlas/quirino): the kind of data wanted. Key-fact cards, census history, age structure, a sortable municipality table, a choropleth map, land and climate, economy, leaders, history, nearby provinces, numbered sources.
- **PPDO Isabela** (https://ppdoisabela.com/): the kind of site wanted. A provincial planning office's public site with a Data Bank (Economic, Social, Infrastructure, Environmental, Institutional, Other profiles), Plans & Reports, a Provincial Atlas, news and contact.

The user wants it "better" than both. What the references get wrong, which this site must not repeat (found by reading them):

- PPDO Isabela: About and Divisions pages return 404; news stale since Oct 2025; template leftovers ("Your Website 2023"); data hidden behind dropdowns; heavy hero video.
- Scene.ph: a single page is dense; no downloadable datasets seen; data is a third party's reading of public sources, not the province's own.

**Audience:** the provincial planning office (staff who must keep it current and cite it), residents (quick answers about their own town), and students (clear explanations, numbers they can read and cite, with sources shown).

## Goals

1. Data is visible on arrival, not behind menus: key Quirino figures on the homepage.
2. Every figure shows its source and year.
3. A Data Bank with the six PPDO-style profile categories, as real tables and charts. Tables and charts are not downloadable; they are for reading only.
4. An Atlas: map of the 6 municipalities, colourable by population, density and growth.
5. One page per municipality (Aglipay, Cabarroguis, Diffun, Maddela, Nagtipunan, Saguday), generated from one template.
6. Plain-language explanations of terms for residents and students (a glossary).
7. Office staff can update a number by editing one data file and rebuilding. No database, no server.
8. Fast on weak mobile connections; works without JavaScript for text and tables.
9. Working navigation: no dead links at launch.

## Non-goals

- No user accounts, comments, or admin back-end.
- No live data feeds or APIs. Figures are published from official releases and updated by hand.
- No copying of Scene.ph's or PPDO Isabela's text, images or layout. Data comes from primary public sources.
- Barangay-level pages (132) are not in the first release. The structure must allow them later.
- Not a news site in the first release.

## Anti-goals (failure even if it technically works)

- A site that looks finished but whose numbers are wrong, undated or unsourced.
- A site only a developer can update.
- Broken links, template placeholders, or stale "latest news" at launch.

## Constraints

- Static output only; hostable free (GitHub Pages, Netlify, Cloudflare Pages).
- Works on low-end phones and slow connections.
- Data should come from primary sources: PSA census, PSGC, COMELEC, PAGASA, BLGF, DILG, OpenStreetMap, UN OCHA boundaries, Philippine laws. Each licence must be respected and credited.
- The two reference sites reported dates in 2026; figures must be re-verified against the primary source before use, not taken from the references.
- The project folder (d:\Quirino_Glance) is empty and is not a git repository.

## Approaches considered

- **A. Plain HTML/CSS/JS, no build tools.** Simplest to open and host. Rejected: town pages would be six copies of one file, every layout fix is a six-file edit, and 132 barangay pages later would be unmanageable.
- **B. Static site generator (Astro) with data in CSV/JSON files. Chosen by the user.** One template generates town pages (and later barangay pages); data lives in plain files; output is static. Cost: needs Node.js for the build step.
- **C. JavaScript app (React).** Rejected: heavier, slower on weak connections, worse for search engines, harder for a non-technical office to maintain.

## Decisions made with the user

- Audience: office, residents, students.
- Approach B (static site generator, data in files).
- Content scope modelled on the two reference sites (above).
- **Data sourcing:** I gather everything from primary public sources; the office may review later. Anything that cannot be verified ships as "data pending", never guessed.
- **Publisher:** an independent project, not the provincial government or PPDO. Every page footer and the About page carry a clear disclaimer; no provincial seal; nothing is called "official". Name, branding and domain are the user's own.
- **Updater:** only the user updates the site. The build runs on the user's own computer (Node.js), so no automatic rebuild or staff tooling is needed. Goal 7 therefore means "easy for one person to update", with a short update guide and a check that catches malformed data files before publishing.

## Calls I made (the user has not decided these; please correct)

- **Generator:** Astro, with Chart.js for charts and Leaflet for the map.
- **Language:** English first. Filipino versions can be added later; structure should not prevent it.
- **Site name:** "Quirino at a Glance", chosen by the user. Held in one config value.
- **Data format:** CSV for tables (so the user can edit in Excel; not offered to visitors as downloads), JSON for structured records, one folder per topic.
- **Boundaries:** UN OCHA municipality boundaries, shown as a guide, not legal boundaries.
- **Hosting:** left open; any free static host works.
- **Visual direction:** clean, high-contrast, mobile-first; a civic look, not a template look. Palette and type are left to the builder.
- **Homepage:** key-figure cards, search box, entry points to Data Bank, Atlas, Towns; no hero video.

## More calls I made after the builder check (correct any of these)

- **Data model:** long-format CSVs with columns for place, indicator, year, value, source and licence. Full history is kept (all census years), not only the latest value, so charts and growth rates come from the same files.
- **Atlas:** draw UN OCHA polygons only, with no map tiles, to keep pages light. If the OCHA file proves outdated or restrictive, switch to another open boundary source. The map always carries a "guide, not legal boundary" note.
- **Plans & Reports:** built as a list read from a data file. If the office has no documents at launch, the page ships with a clear "no documents published yet" state rather than being hidden.
- **Name:** held in one config value so it is a one-line change if it ever changes.
- **Launch bar:** WCAG 2.1 AA, every chart paired with a data table, a modest page-weight budget for slow mobile, and the last two versions of major browsers.
- **Gaps in data:** a category without verified data ships with a visible "data pending" state, never a guessed number.

## Site structure (first release)

- Home
- Data Bank: Economic, Social (People), Infrastructure, Environmental (Land & Climate), Institutional (Government), Other; each with tables and charts (read-only, no downloads)
- Atlas: municipality choropleth map
- Towns: six municipality pages
- Plans & Reports: list of documents the office supplies (the content is the office's to provide)
- About, Glossary, Sources, Contact

## What is left to the builder

- Visual design details, component choices, page copy for the explanatory text.
- File and folder layout of data and templates.
- Search implementation (client-side index is expected).
- Gathering and verifying each figure against its primary source, and recording source, year and licence beside it.
- Accessibility pass (keyboard, contrast, alt text, table markup).
