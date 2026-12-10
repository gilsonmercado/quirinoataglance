# Quirino at a Glance — Economy and farming (Stage 3, part 1)

## Intent and why

The owner wants an open website with all the data about Quirino. The Data Bank's Economy page and the homepage Economy tile are empty. This part fills them with official figures. Later parts of stage 3 (schools and health; government; land, weather and hazards; history and culture) each get their own design.

## Goals

1. The Economy page shows the size of the economy, its growth, the figure per person, where it comes from by industry, poverty, and rice and corn harvests.
2. The homepage Economy tile shows the latest size of the economy.
3. Every figure comes from PSA by import (never typed), with source, year and licence.

## Non-goals

Local government income, spending and income class (not in these PSA tables; they stay "Data pending" for the government part). Figures by town (these tables are provincial). Forecasts, comparisons with other provinces, downloads.

## Anti-goals

A figure with the wrong unit (thousands shown as millions). A half-finished year shown as a full year's harvest. Real and current-price figures mixed without saying which is which.

## Source (checked 10 December 2026: each table lists Quirino)

PSA OpenSTAT PXWeb API, `https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/`:

| Figure | Table | Choice | Years |
|---|---|---|---|
| Size of the economy (GDP) | `2A/PPA/0012A5FPPA0.px` | current prices | 2018–2025 |
| Growth | `2A/PPA/0032A5FPPA2.px` | constant 2018 prices, as published | 2019–2025 |
| Per person | `2A/PPA/0092A5FPPA8.px` | current prices | 2018–2025 |
| By industry (16 sectors) | `2A/PPA/0022A5FPPA1.px` | current prices | latest year shown |
| Poverty among population | `1F/FY/0031F3DF020.px` | poverty incidence (%) | 2018, 2021, 2023 |
| Palay and corn harvest | `2E/CS/0012E4EVCP0.px` | Palay and Corn, period Annual, metric tons | 1987 onward |

## Approaches considered

- **A. Fill the existing Economy page (chosen by the owner).** One place for the economy; menu unchanged.
- **B. A new "Economy & Farming" page.** More room for farming, but two places about the economy.

## Design

```
Economy                                   (orange banner)
Key figures:  Size of the economy · Per person · Growth · Poverty
Chart + table: Size of the economy, by year
Chart + table: Growth per year
Chart + table: Economy per person
Table:         Where the money comes from (16 industries, latest year, largest first)
Chart + table: Poverty (2018, 2021, 2023)
Farming:       Chart + table: Rice (palay) harvest · Corn harvest
Local government income, spending, income class: Data pending
```

- Plain words on the page: "current prices" is explained as "in the money of that year"; growth is "after removing price rises". Glossary entries are added for any new term.
- PSA's footnotes on the Quirino poverty figures are read and, if they affect meaning, stated under the chart.
- The importer converts units from what the table states to the unit the site shows, and stops with an error if a table's title, unit or columns are not what it expects, or if Quirino is not found exactly once. A harvest year is included only when PSA publishes its annual figure.
- The homepage tile shows the latest GDP with its source and year, like the other tiles.

## Constraints

As earlier stages: static site; no new dependencies; colours from tokens only; WCAG AA; works at 320 px and without JavaScript (tables carry every figure); page-weight budgets are not raised (this page falls in the 90 KB chart tier); view-only tables; never "official".

## Left to the builder

How the importer is split into files, indicator ids, how the key-figure and chart sections reuse `KeyFigure`, `ChartWithTable` and `DataTable`, and how many years the harvest chart labels on a phone.
