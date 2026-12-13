# Quirino at a Glance

An independent, static website with data, maps and plans for Quirino province
(Cagayan Valley, Philippines), written in plain language for residents,
students and local government staff.

It is **not** run by, or affiliated with, the provincial government or any
government office. Every figure shows its source, year and licence. Where a
figure has not been found or verified, the site says **"Data pending"** instead
of guessing.

## What is on the site

- **Home** – a photo of the province, four topic tiles (People, Land & Maps,
  Economy, Towns & Barangays), key figures and search.
- **Data Bank** – figures by category (social, economic, environmental,
  institutional, infrastructure, other), read-only. The Economy page shows the
  size and growth of the province's economy, its industries, poverty, and the
  rice and corn harvests; local government money is still pending. The People
  page shows registered births and deaths by year and by town (counted by
  usual residence). Schools are still pending. The Land and climate page shows
  satellite-model rain and temperature estimates by month, height above sea
  level by town, and links to the government's hazard maps; rainy days and
  rivers are still pending.
  The People tab (`/data-bank/people/`) shows census counts back to 1939,
  comparison with Cagayan Valley, town shares, an age pyramid, registered
  voters, households, and births and deaths. A tab bar links the Data Bank
  pages (Overview, People, Places, Land, Economy, Government, History, Sources);
  the old social and other category addresses forward to the People tab.
- **Atlas** – a map of the six municipalities, coloured by population, density
  or growth, and a barangay map that shows one town at a time, coloured by
  population. The shapes are a guide, not legal boundaries.
- **Towns** – one page for each of Aglipay, Cabarroguis, Diffun, Maddela,
  Nagtipunan and Saguday, with a table of its barangays and its elected
  mayor and vice mayor.
- **Government** – the elected governor, vice governor and representative, and
  the mayor and vice mayor of each town, from early 2025 election results
  (`data/officials.csv`). Local government money is still pending.
- **History and culture** – the laws that made Quirino a province and created
  two of its towns, and a few celebrations from news reports (`data/history.csv`).
- **Featured places** – a few places in Cabarroguis, each with a credited
  photo from Wikimedia Commons and a short summary of the source it comes
  from (`data/stories.csv`).
- **Barangays** – one page for each of the 132 barangays, with its population,
  households and where it is.
- **Plans & Reports**, **Glossary**, **Sources**, **About**, **Contact**, and
  a site search.

## The look

The brand colour is the orange of the logo. The menu groups pages under About,
Data, Atlas and Towns, the home page opens with a photo beside the key figures, and every other page starts
with an orange title banner. All colours are defined in
[`src/styles/tokens.css`](src/styles/tokens.css), and the tests check their
contrast.

## How it works

The site is built with [Astro](https://astro.build) and needs no server or
database. All figures live in plain CSV files in [`data/`](data), so one
person can update them in a spreadsheet:

| File | What it holds |
| --- | --- |
| `places.csv` | the province, its six municipalities and 132 barangays (with PSGC codes) |
| `indicators.csv` | what is measured, its unit and decimals |
| `observations.csv` | one row per figure: place, indicator, year, value, source, licence |
| `sources.csv` | where each figure came from |
| `documents.csv` | plans and reports |
| `glossary.csv` | plain-language terms |
| `images.csv` | photos used on the site, with author, licence and source |
| `last-checked.txt` | one date (YYYY-MM-DD): the day the figures were last checked |

An empty value is shown as "Data pending". Rates are stored as published and
never calculated here. A few figures are worked out from PSA's numbers instead
of copied: the number of barangays and municipalities (counted from PSA's
list), the three age groups (added up from PSA's five-year groups) and each
barangay's share of its town's population. Some peso figures on the economy are
turned from thousands into millions or rounded to whole numbers.

Charts and tables are not downloadable. Charts always have a table next to
them, and text and tables work without JavaScript.

## Getting started

You need Node.js `^22.23.4`, `^24.15.0` or `>=26`.

```bash
npm install
npm run dev        # local site at http://localhost:4321
npm run build      # checks the data, builds the site and the search index
npm run preview    # serve the built site
```

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run check:data` | validates every CSV in `data/` (the build runs this first) |
| `npm run report:pending` | lists the figures the site shows that are still missing |
| `npm run import:openstat` | re-imports census (barangays included), economy, poverty, harvest, and births and deaths figures from PSA OpenSTAT |
| `npm run build:barangay-boundaries -- <file>` | rebuilds the barangay map shapes from a downloaded boundary file ([how](docs/UPDATING.md#rebuild-the-barangay-map-shapes)) |
| `npm test` | unit and page tests |
| `npm run test:launch` | browser checks: accessibility, links, page weight |
| `npm run typecheck` | TypeScript check |

## Updating the data

Read [docs/UPDATING.md](docs/UPDATING.md). It explains the data files, how to
add a figure, how to change the elected leaders after an election, how to
re-run the import, and what is still missing.

## Data and credits

- Census, economy, poverty and harvest figures come from the Philippine
  Statistics Authority (PSA) OpenSTAT portal. The portal states no licence, so rows are recorded as
  "No licence stated by PSA; attributed to PSA". Check PSA's terms of use
  before reusing the data.
- Municipal boundary shapes: geoBoundaries gbOpen PHL ADM3 (2020),
  CC BY 3.0 IGO.
- Barangay boundary shapes: OCHA COD-AB "Philippines - Subnational
  Administrative Boundaries", from NAMRIA and PSA, CC BY-IGO
  (<https://data.humdata.org/dataset/cod-ab-phl>). Simplified by this site; a
  guide, not legal boundaries.
- Photos: each one's title, author, licence and source come from
  `data/images.csv`. The credit sits beside each photo (town pages, Featured
  places); the "Photo credits" list on the Sources page shows only the home
  page photo. Photos must be CC BY, CC BY-SA, CC0 or public domain,
  and they keep their own licence. To change one, see
  [docs/UPDATING.md](docs/UPDATING.md).
- Software: Astro, Chart.js, Leaflet and Pagefind, credited on the Credits
  page.
- Licences for this project: the code is MIT ([LICENSE](LICENSE)). The
  site's own text and compiled tables are CC BY 4.0
  ([LICENSE-CONTENT.md](LICENSE-CONTENT.md)). The figures themselves belong
  to their sources (PSA, DENR, geoBoundaries and others) and keep their own
  terms. No licence is stated on the OpenSTAT portal, so check PSA's terms
  before reuse.
- `data/last-checked.txt` holds the date the figures were last checked
  against their sources. The site shows it in the footer and on the Sources
  page.

## Design and plan

The design and the implementation plan are in
[docs/superpowers](docs/superpowers).
