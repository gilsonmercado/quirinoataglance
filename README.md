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
  institutional, infrastructure, other), read-only.
- **Atlas** – map of the six municipalities, coloured by population, density
  or growth. The shapes are a guide, not legal boundaries.
- **Towns** – one page for each of Aglipay, Cabarroguis, Diffun, Maddela,
  Nagtipunan and Saguday.
- **Plans & Reports**, **Glossary**, **Sources**, **About**, **Contact**, and
  a site search.

## The look

The brand colour is the orange of the logo. The menu groups pages under About,
Data and Towns, the home page opens with a photo, and every other page starts
with an orange title banner. All colours are defined in
[`src/styles/tokens.css`](src/styles/tokens.css), and the tests check their
contrast.

## How it works

The site is built with [Astro](https://astro.build) and needs no server or
database. All figures live in plain CSV files in [`data/`](data), so one
person can update them in a spreadsheet:

| File | What it holds |
| --- | --- |
| `places.csv` | the province and its six municipalities (with PSGC codes) |
| `indicators.csv` | what is measured, its unit and decimals |
| `observations.csv` | one row per figure: place, indicator, year, value, source, licence |
| `sources.csv` | where each figure came from |
| `documents.csv` | plans and reports |
| `glossary.csv` | plain-language terms |
| `images.csv` | photos used on the site, with author, licence and source |
| `last-checked.txt` | one date (YYYY-MM-DD): the day the figures were last checked |

An empty value is shown as "Data pending". Rates are stored as published and
never calculated here.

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
| `npm run import:openstat` | re-imports census figures from PSA OpenSTAT |
| `npm test` | unit and page tests |
| `npm run test:launch` | browser checks: accessibility, links, page weight |
| `npm run typecheck` | TypeScript check |

## Updating the data

Read [docs/UPDATING.md](docs/UPDATING.md). It explains the data files, how to
add a figure, how to re-run the import, and what is still missing.

## Data and credits

- Census figures come from the Philippine Statistics Authority (PSA) OpenSTAT
  portal. The portal states no licence, so rows are recorded as
  "No licence stated by PSA; attributed to PSA". Check PSA's terms of use
  before reusing the data.
- Municipal boundary shapes: geoBoundaries gbOpen PHL ADM3 (2020),
  CC BY 3.0 IGO.
- Home page photo: "Quirino 1" by Richardsmarcelo,
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0), via
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Quirino_1.jpg).
  Photos must be CC BY, CC BY-SA, CC0 or public domain; they are credited on
  the page and under "Photo credits" on the Sources page. They keep their own
  licence. To change one, see [docs/UPDATING.md](docs/UPDATING.md).
- Software: Astro, Chart.js, Leaflet and Pagefind, credited on the Sources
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
