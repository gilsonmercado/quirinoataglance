# Quirino at a Glance — Births and deaths (Stage 3, part 2)

## Intent and why

The owner wants an open website with all the data about Quirino, for the planning office, residents and students. Stage 3 part 2 was "schools and health". PSA does not publish school figures for Quirino (only for the whole Cagayan Valley region), so the owner chose to start with what PSA gives directly for Quirino and its towns: registered births and deaths. Schools stay "Data pending" for a later part. School-by-school data (DepEd) and health facility lists (DOH) would be separate parts with their own designs.

## Goals

1. The People page (Data Bank, `social`) gets a "Births and deaths" part: key figures for the latest year, births and deaths each year from 2013, and the six towns side by side.
2. Each town page shows that town's births and deaths for the latest year.
3. Every figure comes from PSA by import (never typed), with source, year and licence.

## Non-goals

Schools, enrolment, teachers, literacy (no Quirino figures in PSA's tables). Hospitals and clinics lists. Causes of death. Rates per 1,000 people or other figures the site works out. Barangay figures. Downloads.

## Anti-goals

- Counting births where they happened instead of where the mother lives. The provincial hospital is in Cabarroguis, so by place of occurrence Cabarroguis shows 1,788 births in 2024 instead of 482, and the other towns look nearly empty.
- Taking a row for a different place with the same name: "Quirino" is also a town in Isabela, Ilocos Sur and other provinces, and "President Quirino" is in Sultan Kudarat.
- Presenting the latest year as final without saying that late registrations can still add to it.

## Source (checked 10 December 2026: each table lists Quirino)

PSA OpenSTAT PXWeb API, `https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A/VS/`, POST `{"query":[],"response":{"format":"csv"}}`, no key:

| Figure | Table | Choice | Years | Level |
|---|---|---|---|---|
| Births per year | `BI/0221A1ABIR0.px` | usual residence of mother, both sexes | 2013–2023 | province |
| Deaths per year | `DE/0361A1ADEA0.px` | usual residence, both sexes | 2013–2023 | province |
| Births, latest year | `BI/0011A1ABIB8.px` | usual residence (of mother), both sexes | 2024 | province and towns |
| Deaths, infant deaths, maternal deaths, latest year | `DE/0021A1BDED6.px` | place of usual residence | 2024 | province and towns |

Values seen on 10 December 2026: births 3,619 (2013) … 3,155 (2023), 2,750 (2024); deaths 864 (2013) … 1,524 (2021) … 1,276 (2023), 1,237 (2024); 2024 infant deaths 33, maternal deaths 1. Town births 2024 (by mother's residence): Aglipay 406, Cabarroguis 482, Diffun 756, Maddela 503, Nagtipunan 372, Saguday 231 (sum 2,750). The yearly series for the province joins two tables: 2013–2023 from the series tables and 2024 from the latest-year tables, all by usual residence.

## Approaches considered

- **1. People page plus each town page (chosen by the owner).** Fits where population already is; towns get their own figures.
- **2. A new "Health" category page.** Clearer once more health data exists, but a seventh category changes the homepage tiles and menu, and the page would be thin.
- **3. Town pages only.** Smallest, but no trend and no side-by-side view.

## Design

```
People (Data Bank)        existing population sections stay as they are, then:
Births and deaths
  Key figures: Births · Deaths · Infant deaths   (latest year, each with source)
  Chart + table: births and deaths each year, 2013 to latest
  Table: the six towns — births, deaths, infant deaths, maternal deaths (latest year), sortable
  Note: "These are births and deaths registered with PSA. Some are registered late,
         so the latest year can still rise."

Town page
  Births and deaths (latest year): Births · Deaths   (KeyFigure, with source)
```

- Places are matched by the table's level, not by name alone: the Quirino province row, then the six towns that follow it. The importer stops with an error if Quirino or any of its six towns is not found exactly once at the right level, if a table's title or unit changed, or if a cell holds a mark it does not know (same rules as the economy importer).
- The importer checks that the six towns add up to the Quirino row for births and for deaths, and stops if they don't.
- The current year is never imported (PSA has not finished it).
- Glossary entries for new terms (registered birth, infant death, maternal death, usual residence).

## Rules settled before planning (designer's calls)

1. **Finding the rows.** PSA's CSV marks the level with leading dots: the province row is `....QUIRINO` (upper case; the series tables may start it with a `…` character), and its towns follow as `......Aglipay`, `......Cabarroguis` and so on, with more dots, until the next row at province level or above. The importer takes the Quirino province row (upper case, province level) and the town rows directly under it, and expects exactly these six: Aglipay, Cabarroguis, Diffun, Maddela, Nagtipunan, Saguday. Rows named "Quirino" at town level (towns in other provinces) or "President Quirino" are never taken. Any other result stops the import.
2. **Joining the years.** The series tables give every year they hold; the latest-year tables add their one year only if the series does not already have it. Years must run without a gap from 2013 to the latest; a gap stops the import. When PSA later adds 2024 to the series table, the series value is used and the latest-year table only supplies the towns. A year equal to or after the current calendar year is never imported.
3. **The province 2024 point** on the chart is the Quirino row of the latest-year tables, so the chart, the key figures and the town table use the same 2024 numbers; the importer checks the six towns add up to that row.
4. **Late registration.** The note is on the People page under the key figures, and a short sentence ("Registered births and deaths; the latest year can still rise as late registrations come in.") sits under the town-page figures.
5. **Infant and maternal deaths** are shown for the latest year only (PSA's series table has no Quirino history for them); no trend.
6. **Town table** uses the existing sortable DataTable (a table that works without JavaScript; sorting is an extra); default order is town name, as elsewhere on the site.
7. **Page weight.** Measure the People page first. If its styles or size would crowd other category pages, give it its own route as Economy has; the builder may do so without asking.

## Constraints

As earlier stages: static site; no new dependencies; colours from tokens only; WCAG 2.1 AA; works at 320 px and without JavaScript (tables carry every figure); page-weight budgets are not raised (People and town pages are in the 90 KB chart tier; town pages have about 6 KB to spare); view-only tables; never "official"; every figure shows source, year and licence ("No licence stated by PSA; attributed to PSA").

## Left to the builder

Indicator ids and labels; chart type; where the new part sits among the existing People sections (after them is the default); whether the People page gets its own route the way Economy did, so its styles are not sent to other category pages; exact source names (short and plain, as for the economy sources).
