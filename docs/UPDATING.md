# How to update Quirino at a Glance

This guide is for one person who looks after the site. You do not need to be a programmer. Everything on the site comes from a few spreadsheet-style files in the `data` folder. You change a file, run two checks, and copy the result to a web host.

## 1. One-time setup

1. Install Node.js from https://nodejs.org. Pick a version that is **22.23.4 or newer in the 22 line, 24.15.0 or newer in the 24 line, or 26 and above** (Astro needs 22.23.4 or newer; the jsdom test tool rules out 23 and 25 and older 24s). The site's tests need one of these. The simplest choice is the current "LTS" download. The site was built and checked with Node 24.
2. Open a terminal in the project folder (on Windows: open the folder, click the address bar, type `cmd` and press Enter).
3. Run `npm install`. It downloads what the site needs. It takes a few minutes the first time.
4. Set your own name for the project history (see "Your name in the history" below).

To see what Node you have, run `node -v`.

## 2. Change the figures

The figures live in the `data` folder as `.csv` files. Open them with Excel or Notepad. If you use Excel, save as "CSV UTF-8 (Comma delimited)" and keep the file name.

### observations.csv (the figures)

One row for each place, each indicator and each year. Columns:

| Column | What to put |
| --- | --- |
| `place` | The place id from `places.csv`, such as `quirino` or `diffun` |
| `indicator` | The indicator id from `indicators.csv`, such as `population` |
| `year` | Four digits, such as `2020` |
| `value` | A plain number, no commas, no units, no `%` sign. Leave it **empty** if the figure is not known: the site then shows "Data pending" |
| `source` | The source id from `sources.csv` |
| `licence` | How the source says the data may be reused. **Required** when there is a value. It is shown next to the source under each figure |

Rules:

- Never put the same place, indicator and year on two rows.
- Enter every figure, including rates and density, exactly as the source published it (for example `1.25` for 1.25%). The site shows a figure you enter as it is and never recalculates it. (A few figures are worked out for you: the importer counts the barangays and municipalities and adds up the age groups, and the site works out each barangay's share of its town's population. See "Importing figures from PSA OpenSTAT" and "Barangays" below.) If you work one out yourself, such as a density from population and area, it is a separate figure: give it its own indicator row and its own source row describing how it was calculated.
- Never type `0` for "unknown". Leave it empty.
- A row with a value needs both a source and a licence. Every year shown in a table or chart gets its own source line, so enter the right source on each row.

### Other files

- `places.csv`: the province, its six towns and their 132 barangays (`id`, `name`, `type`, `psgc`, `parent`). `type` is `province`, `municipality` or `barangay`. `parent` is filled for barangays only: it is the id of the town, such as `diffun`. The importer writes the barangay rows, so do not edit them by hand.
- `indicators.csv`: what is measured (`id`, `category`, `label`, `unit`, `decimals`, `glossary_id`). `category` is one of economic, social, infrastructure, environmental, institutional, other.
- `sources.csv`: every source used (`id`, `name`, `url`, `licence`, and an optional `short_name`). **To add a source:** add one row, with a short `id` (letters, numbers, dashes), the name people would recognise, the web address, and the licence. `short_name` is an optional one-line label such as "PSA OpenSTAT, 2024 census". Figure cards show it as "Source: <short name> · <year>", linked to this source on the Sources page, where the full name and licence stay. Without it the cards show the full `name`. Tables and charts always show the full name. `npm run check:data` rejects a `short_name` that spans more than one line. The importer fills it for its own rows.
- `documents.csv`: the Plans & Reports page (`title`, `year`, `url`, `description`). **To add a document:** add one row with a link to where the document is published. The site links to it; it does not copy it.
- `images.csv`: the photos and their credits. See "Add or replace the home page photo" below.
- `glossary.csv`: plain-language definitions (`id`, `term`, `definition`). **To add a glossary term:** add a row. If it explains an indicator, put the same `id` in that indicator's `glossary_id` column in `indicators.csv`.

### last-checked.txt (the "last checked" date)

`data/last-checked.txt` holds one date written YYYY-MM-DD, such as `2026-12-09`. The site shows it as "Figures last checked on 9 December 2026" in the footer of every page and on the Sources page. `npm run check:data` (and so the build) fails if the file is missing, is not written YYYY-MM-DD, is not a real calendar date, or is in the future.

- `npm run import:openstat` updates it by itself to today's date after a successful import.
- After you check or edit figures by hand, **update it by hand**. It means the last day you compared the figures with their sources, so do not change it unless you really did that.

## 3. Check, build, preview

Run these in the terminal, in order:

1. `npm run check:data` checks the files for mistakes: an unknown source id, a missing source or licence, a number written like `12,345`, an empty `decimals`, not exactly one province, or a web address that does not start with `http://` or `https://`. It prints "Data OK" or tells you the file and row to fix. Fix every message before going on.
2. `npm run build` runs the same check first, and stops if it finds a mistake. Otherwise it builds the site into the `dist` folder.
3. `npm run preview` shows the built site on your own computer. Open the address it prints (usually http://localhost:4321) and look at a few pages.

Optional, before a big publish: `npm run test:launch` checks for dead links, accessibility problems, heavy pages and leftover placeholder text. `npm test` runs the full set of project tests.

To see what is still empty, run `npm run report:pending`. It lists every figure the site shows that has no value yet, by category and by place, and prints a count. The province is listed for every indicator (the Data Bank pages show them all). A town is listed only for the indicators on the town pages: population, growth, share of province, land area, density, and registered births and deaths. Other indicators for a town would not appear anywhere, so they are not asked for. (The town urban shares are imported and stored, but no town page shows them yet, so they are not counted as pending or filled.) Barangays are not listed in this report.

## 4. Publish

The finished site is the **`dist` folder**. Any web host that serves plain files can use it. The simplest is Netlify drag-and-drop:

1. Run `npm run build`.
2. Go to https://app.netlify.com/drop and sign in.
3. Drag the `dist` folder onto the page. Netlify gives you an address. You can later attach your own domain in Netlify's settings.
4. To update, build again and drag the new `dist` folder onto the same site's "Deploys" page.

GitHub Pages and Cloudflare Pages also work with the same `dist` folder.

## 5. Change the site name or contact email

Open `src/config/site.ts` in Notepad.

- Site name: change the text after `name:`.
- Report a mistake form (keeps your email private): get a free access key at web3forms.com using your email; they email you the key. Inside the `site` block, add a line `contact: { formKey: "your-key" },`. The Contact page then shows the form, and every page's footer links to it. Reports arrive in your inbox with the subject "Quirino at a Glance: mistake report"; press Reply to answer a visitor who left their email. The key is public by design and does not show your address. Without a key the form and the footer link stay hidden.
- Contact email (shown publicly): add `email: "you@yourdomain"` inside the same `contact: { … }` braces. Leave it out to keep your address off the site. With neither set, the Contact page says contact details have not been added yet.

Then run the check and build again.

## Your name in the history

The project keeps a history of changes (git). It is currently set to a placeholder name: `Quirino at a Glance <noreply@localhost>`. Before you push to a shared place such as GitHub, set your own so the history says who made each change:

```
git config user.name "Your Name"
git config user.email "you@yourdomain"
```

This only affects this project folder. If you leave the placeholder, every change will be credited to a name that is not you.

## Importing figures from PSA OpenSTAT

`npm run import:openstat` fetches twenty PSA OpenSTAT tables (ten census tables, six on the economy, poverty and harvests, and four on registered births and deaths; no key needed, one request at a time with a short pause) and writes the figures into `data/observations.csv`, the table descriptions into `data/sources.csv`, and the 10-digit PSGC codes into `data/places.csv`. Re-running it is safe: it replaces only its own rows (the sources `psa-openstat-popcen-2024`, `psa-openstat-counts-2024`, `psa-openstat-census-2020`, `psa-openstat-census-2000-2015`, `psa-openstat-land-density-2024`, `psa-openstat-growth-2024`, `psa-openstat-household-size-2024`, `psa-openstat-urban-2024`, `psa-openstat-age-2024`, `psa-openstat-age-2020`, `psa-openstat-yearbook-2007`, `psa-openstat-ppa-2025`, `psa-openstat-poverty-2023`, `psa-openstat-crops`, `psa-openstat-births`, `psa-openstat-deaths`) and never touches rows you entered by hand. Do not edit those rows yourself: the next import writes them again. It also sets `data/last-checked.txt` to today's date, but only after everything else was written. Then run `npm run check:data` and `npm run build`.

What it covers (figures are copied as published, except that the barangays and municipalities are counted, the age groups are added up, and some peso figures are turned into millions or rounded):

- Population of the province for 2000, 2010, 2015, 2020 and 2024, and of the six towns for 2024.
- Households of the province for 2020 and 2024, and of the six towns for 2024.
- Number of barangays and municipalities, counted from the rows the 2024 table lists under Quirino (132 and 6). They have their own source row, `psa-openstat-counts-2024`, which says they are counted by this site.
- Land area (2019) for the province and the six towns, and population density (2015, 2020, 2024) for the same, as published. Land area comes from the DENR Land Management Bureau 2019 Masterlist of Land Areas (named in the table's source note), so it is stored under 2019 with its own source row, `psa-openstat-land-area`; density stays on the 2024 table source.
- Average annual population growth rate for the province only, for the period ending in 2015 (2010-2015), 2020 (2015-2020) and 2024 (2020-2024). Towns stay pending: PSA publishes no town growth in these tables.
- Average household size (2024), province only.
- Urban population as a percent of total population (2024), as published, for the province and the six towns (new indicator `urban_population_pct`).
- Total population of the province for the 2007 census (as of 1 August 2007), from the Philippine Statistical Yearbook table 1.1 (`DB/3S/C1/0011A2BPLD0.px`, source `psa-openstat-yearbook-2007`). Only the 2007 value is taken from it. The import stops unless the province row is found exactly once and that table's 2000, 2010, 2015, 2020 and 2024 values equal the figures already imported, and the 2007 value is a whole number. The chart shows 2007 between 2000 and 2010 on a category axis, so the years are spaced equally.
- Age structure of the province for 2020 and 2024, as head counts: people aged under 15, 15 to 64, and 65 and over (indicators `age_under15_count`, `age_15_64_count`, `age_65plus_count`). These are household population (not total population), both sexes. The PSA tables publish five-year age groups only, so the import **sums** them (under 5, 5-9, 10-14; 15-19 to 60-64; 65-69 upwards) and says so in the source name. Sources: `psa-openstat-age-2024` and `psa-openstat-age-2020`. The import stops if the groups do not add up to the table's published total, or if that total differs from the household population in the main census table (203,530 in 2020; 210,616 in 2024; both match). No percentages are stored or computed. The indicators `age_under15_pct`, `age_15_64_pct` and `age_65plus_pct` stay defined but are on hold: they are listed in `ON_HOLD_INDICATORS` in `src/config/shown.ts`, so no page shows them and the pending report does not count them. Towns and sex are not imported.
- Registered births and deaths (indicators `births_registered`, `deaths_registered`, `infant_deaths_registered`, `maternal_deaths_registered`), counted by usual residence (the mother's for births), never by place of occurrence. The province has births and deaths for every year from 2013 (the series tables, joined to the latest-year table for the last year); infant and maternal deaths, and all four figures for the six towns, are for the latest year only. The import leaves out the year still under way and stops if a year is missing, if a table's title or unit changed, if Quirino or any of its six towns is not found exactly once, or if the towns do not add up to the province. Sources: `psa-openstat-births` and `psa-openstat-deaths`. Once PSA adds the latest year to the series table, the chart and key figure use the series value while the town table adds up to the latest-year table. If the two differ, the import prints a line starting "WARNING" naming the figure, the year and both values; it still finishes, so read the output and check the difference with PSA before publishing.
- Total population and number of households (2024) of each of the 132 barangays, from the same table and source as the town figures (`psa-openstat-popcen-2024`).
- Barangay population for 2020 does not come from OpenSTAT (it has no such table). It comes from PSA's PSGC publication datafile, 4th quarter 2023, column "2020 Population" (source `psa-psgc-4q-2023`; read in the Internet Archive copy of 23 January 2024, which the owner agreed to). Download the .xlsx yourself, keep it outside the project, and run `npm run import:psgc -- <path to the .xlsx>`. It matches barangays by PSGC code, stops and writes nothing unless each town's barangays add up to the town's row in the file and to the 2020 count already in the data and the towns add up to the province, and prints any barangay found on only one side. Re-running replaces only its own rows. Run `npm run import:openstat` first.
- PSGC codes for the province, the six towns and the 132 barangays. It also rewrites all the barangay rows in `data/places.csv`.
- The economy, poverty and harvest figures of the province (see below).

### Economy, poverty and harvests

These show on the Economy page (`/data-bank/economy/`), and the size of the economy also shows on the home page. They are for the province only, not the towns.

| Figure | Indicator ids | What the import does to it |
| --- | --- | --- |
| Size of the economy (gross domestic product), every year PSA lists, in the money of that year | `gdp_current_php` | Thousand pesos turned into million pesos, rounded to a whole number |
| Growth from the year before, after removing price rises | `gdp_growth_pct` | Stored as published |
| Size of the economy per person, in the money of that year | `gdp_per_person_php` | Rounded to whole pesos |
| The 16 industries that make up the economy, newest year only | ids starting `gdp_industry_` | Thousand pesos turned into million pesos, rounded |
| Share of people below the poverty line (2018, 2021, 2023) | `poverty_incidence_pct` | Stored as published |
| Rice (palay) and corn harvests in metric tons, from 1987 | `palay_production_t`, `corn_production_t` | Stored as published; the year still under way is left out |
| Margin of error of the poverty share (lower and upper limit of the 95% range) | `poverty_margin_low_pct`, `poverty_margin_high_pct` | Stored as PSA publishes them, in whole percents |
| Poverty line (pesos for one person for one year) | `poverty_line_php` | Stored as published, in whole pesos |
| The 8 biggest other crops of the newest year (banana, cassava, coconut, mango, squash, gabi, mandarin, avocado) | ids starting `farm_` | Varieties and by-products are left out; the importer keeps the 8 biggest crops, in metric tons, rounded to whole tons |
| Animals on 1 January of the newest year (swine, carabao, goat, cattle, chicken, duck) | ids starting `livestock_` | The count for all farm types together; not rounded |
| Fish farming (aquaculture) and municipal fishing, in metric tons | `fish_aquaculture_t`, `fish_municipal_t` | The importer checks that the two parts add up to the PSA total; the year still under way is left out |

For these, the import also stops, and writes nothing, if a table has a new title or unit, if a cell holds something that is neither a number nor one of PSA's blank marks, if there are not exactly 16 industries or they do not add up to the total, if the total, the per-person figure and the population do not agree with each other, or if an industry has no row in `data/indicators.csv`. Ask someone who can program to look at the message.

The Economy page says "The Philippine Statistics Authority (PSA) warns that some earlier poverty figures for Quirino are less precise." The page file (`src/pages/data-bank/economy.astro`) contains that sentence. Check that it is still true when PSA publishes new poverty figures.

**Still pending on the Economy page:** nothing. Local government income and spending come from scene.ph, and the income class comes from PSA's PSGC datafile. See "Adding to the Economy tab" below.

It stops with an error, and writes nothing, if there are not exactly 132 barangays, if a town's barangays do not add up to the town's population or households, if two barangays in one town would get the same web address, if a value is not a whole number, if the Quirino province row is not found exactly once, if the table does not list exactly the six known towns, or if the six towns do not add up to the province total (population, households and land area; it prints both numbers), if a table lists different towns, if a table's population differs from the figure already imported, or if the age groups do not add up (see above). Census reference dates: 1 May 2000, 2010, 2015 and 2020; 1 July 2024. The `year` column holds the calendar year.

**Licence concern:** the OpenSTAT portal states no licence. The source links point to the OpenSTAT home page, https://openstat.psa.gov.ph/ (the table pages could not be opened with curl, which gets HTTP 403, so no deeper readable page was verified), and each census source name gives the table title. The three economy source names do not: to trace one of those figures to its PSA table, look up the table's path in the `T_ECONOMY` list in `scripts/import-openstat.ts`, and the title the import expects it to have in the `TABLE_META` list in `scripts/openstat-economy.ts`. Rows carry the text "No licence stated by PSA; attributed to PSA". Check PSA's terms of use and change the licence text in `scripts/import-openstat.ts` if they say otherwise. (The descriptions of the three economy sources are in `scripts/openstat-economy.ts`.)

## Importing climate from NASA POWER

`npm run import:climate` fetches the long-term monthly rainfall and temperature for one point near the middle of the province (the centre of the bounding box around the six towns' combined outline; the coordinates are written in the source name) from NASA POWER (no key; it retries if the server is slow). It writes 26 figures for the province into `data/observations.csv` (rainfall and mean temperature for each month, annual rainfall, mean annual temperature), the source `nasa-power-climate` into `data/sources.csv`, and adds the 24 monthly indicators to `data/indicators.csv`. NASA gives millimetres per day; the import turns that into millimetres per month (February is 28 days) and rounds to whole millimetres. Re-running is safe: it replaces only its own rows. These are satellite-model estimates, not weather-station readings. It stops, and writes nothing, if a month is missing, NASA sends its no-data value (-999), the period cannot be read, or the months do not add up to NASA's annual figure within 1%. NASA states no data licence, so rows carry "No licence stated by NASA; attributed to NASA POWER". Then run `npm run check:data`.

## Importing elevation from the Copernicus DEM

`npm run import:elevation` works out the lowest, average and highest elevation (whole metres) for each of the six towns and for the province, from the Copernicus DEM GLO-30 satellite elevation model (30 m pixels, no key). It downloads the four tiles that cover the province (N15 and N16 by E121 and E122, 13 to 48 MB each) into the cache folder `.cache/dem`; that folder is git-ignored and the tiles are never committed. A tile already in the cache is not downloaded again, so delete the folder to fetch fresh ones. The script uses the site's own simplified town outlines in `public/geo/quirino-municipalities.geojson`, so values near the edges can differ a little from the government's own. It writes 21 figures to `data/observations.csv` (three for each town and the province, year = the year of the run) and the source `copernicus-dem-30m` to `data/sources.csv`. Re-running is safe: it replaces only its own rows. It stops, and writes nothing, if a town has fewer than 1,000 pixels with data, a town's average is outside its lowest and highest, a tile that a town overlaps is missing, or the province highest is not the highest town. The licence column quotes the attribution notice Copernicus asks for. Then run `npm run check:data`.

## Elected leaders (data/officials.csv)

The Government page and the "Local government" section of each town page list the elected leaders. They come from one file, `data/officials.csv`, with one row per person.

| Column | What to put |
| --- | --- |
| `place` | `quirino` for the province, or the town id: `aglipay`, `cabarroguis`, `diffun`, `maddela`, `nagtipunan`, `saguday` |
| `office` | For `quirino`: `governor`, `vice-governor` or `representative`. For a town: `mayor` or `vice-mayor`. No other words are allowed. |
| `name` | The person's name, as published. Put it in quotes if it has a comma, for example `"Peña, Jr."`. |
| `party` | The party, such as `PFP`. May be left empty; the site then shows only the name. |
| `source` | The `id` of a row in `sources.csv` |
| `as_of` | The date of the early results the names are taken from (not the day you read them), written YYYY-MM-DD. The pages show it as, for example, "results of 15 May 2025" |

**After an election:** change the rows (the name, party, source and `as_of` of each person who changed), keeping one row for each place and office. If the new names come from a new source, first add it to `sources.csv` (see above) and put its `id` in the `source` column. Update `as_of` to the date of the new results. The page shows the source name, the `as_of` date (written out, "results of 15 May 2025") and the licence under the names. The note on the pages ("Elected 12 May 2025. Names come from early election results, not from a list of those proclaimed. Check with the provincial capitol or the town hall.") is written in `src/components/LeadersNote.astro`; change it there when the election or the kind of results changes. On the site, call them "leaders" (the menu label and the lede say "Leaders") and the numbers "early election results".

Also in `src/components/LeadersNote.astro`: after the next election, change `RESULTS_AS_OF` to the `as_of` date of the new results, and remove the `SUCCESSION` sentence (or write a new one if someone again took office between elections). If you leave them, the Government page keeps telling the old story.

**Between elections** (for example, a vice governor who becomes governor when the office falls vacant): change only the rows of the offices that changed, with a source row for the news report or notice and `as_of` set to the day the person was sworn in. Keep the party of the election results unless a source gives a new one. The credit for such a source says "sworn in" and the date, not "results of". The Government page then shows the sentence `SUCCESSION` in `src/components/LeadersNote.astro`, which says what happened (write it there), and says the other leaders were elected; town pages show only their own leaders. This works by comparing `as_of` with `RESULTS_AS_OF` in the same file, which holds the `as_of` date of the election results; change both, and the election date of the note, after an election.

`npm run check:data` stops, and the build with it, when: the file is missing; a `place` or `source` is not in `places.csv` or `sources.csv`; an `office` is not allowed for that place; a name or `as_of` is empty; `as_of` is not a real date written YYYY-MM-DD; the same place and office appears twice; or a town has no mayor or vice mayor, or the province has no governor or vice governor. The representative and the party may be missing. Then run `npm run build` and look at /government/.

The Government page is close to its page-weight limit, so after editing the note or the credit wording, run `npm run test:launch`.

On the Government page and the town pages, local government income, expenditure and income class, and the number of registered voters, stay "Data pending": no money, income class or voter figures are shown there, and there are no votes or percentages. (The People tab does show the registered voters of the province.)

## Age and sex counts, and registered voters (data/age-sex.csv and data/voters.csv)

Two small files hold counts split into age groups, men and women apart. Both are optional: while a file is missing, the site has nothing to show for it. Save them the same way as the other files ("CSV UTF-8"). The first line of each file is the column names.

**data/age-sex.csv** (people by age and sex):

```
place,year,band,men,women,source
```

**data/voters.csv** (registered voters by age and sex):

```
place,as_of,band,men,women,source
```

| Column | What to put |
| --- | --- |
| `place` | The place id from `places.csv`, such as `quirino` |
| `year` | (age-sex.csv) Four digits, the year of the count, such as `2020` |
| `as_of` | (voters.csv) The date the voter list was counted, written `YYYY-MM-DD` |
| `band` | The age group, typed exactly as in the list below |
| `men` | Number of men or boys: a whole number, no commas |
| `women` | Number of women or girls: a whole number, no commas |
| `source` | The source id from `sources.csv` (add the source there first) |

Age groups for **age-sex.csv** (18 rows for each place and year): `0-4`, `5-9`, `10-14`, `15-19`, `20-24`, `25-29`, `30-34`, `35-39`, `40-44`, `45-49`, `50-54`, `55-59`, `60-64`, `65-69`, `70-74`, `75-79`, `80-84`, `85+`.

Age groups for **voters.csv** (5 rows for each place and date): `18-24`, `25-34`, `35-49`, `50-59`, `60+`.

Excel may turn an age group such as `5-9` or `10-14` into a date. Set the `band` column to "Text" before typing, or edit these two files in Notepad.

Rules (`npm run check:data` stops and says which row is wrong):

- Add all the age groups together: never leave one out and never repeat one.
- Copy the numbers from the source. Do not estimate or fill gaps yourself; if a group is not published, leave the whole set out.
- In age-sex.csv, the 18 age groups, men and women together, must add up to the `household_population` figure in `observations.csv` for the same place and year. This is checked only when that figure has been entered.
- In voters.csv, all men and women of one place and date must add up to the `registered_voters` figure in `observations.csv` for the same place and the year of `as_of`. This is checked only when that figure has been entered.

### Adding to the People tab (/data-bank/people/)

- **A new census year:** add one row for each indicator (population, households, and so on) to `observations.csv` for `quirino` and for each town, with the year, the value, the source id and the licence. Three more things are needed for the new year to appear. (1) Add the census year and the date people were counted to `CENSUS_DATES` in `src/config/census.ts`: a year that is not in that list is left out of the census table and the chart, and `npm run check:data` stops with a message if the province has a population for such a year. (2) Add the figures for Quirino and for each town. (3) Add the `population` figure of the four other provinces of Cagayan Valley (Batanes, Cagayan, Isabela, Nueva Vizcaya) for that same year: the Cagayan Valley comparison uses Quirino's newest census year and shows "Data pending" until all five provinces have a population for it. Counts from before 2000 are shown as "as the province was then"; do not change older rows to fit today's area.
- **Age and sex rows:** add all 18 age groups for the place and year to `age-sex.csv` (rules above). The age pyramid and the age-by-sex table show only the latest year. The broad age-group table (young, working age, older) is separate: it shows every year that has figures.
- **Voter rows:** add all 5 age groups for the place and date to `voters.csv`, and enter `registered_voters` in `observations.csv` so the two can be compared.
- **A new province** (for the comparison with Cagayan Valley): a row in `places.csv` does nothing by itself. Add the province's id to `CAGAYAN_VALLEY` in `src/config/census.ts` (only the five provinces of Cagayan Valley belong there), and add its `population` figure for Quirino's newest census year to `observations.csv`. The comparison only works when all the provinces in that list have a figure for that year: if one has none, the whole Cagayan Valley block shows "Data pending", it is not left out.
- **The tab bar** (Overview, People, Places, Land, Economy, Government, History, Sources) is listed in `src/config/tabs.ts`. Edit that one list to rename a tab or change the order.
- **Page weight:** the People tab has its own page-weight limit of 15 KB. After adding rows, run `npm run test:launch`; if the People tab is over, tell whoever looks after the site rather than raising the limit.

### Adding to the Places tab (/data-bank/places/)

- **What the map shows:** the six towns, drawn when the site is built from `public/geo/quirino-municipalities.geojson`. A choice of three shadings (People, People per km², Growth a year) sits above it; People shows first, and the choice works without JavaScript and by keyboard. Each shading has four steps with a key and a "No figure" hatch for a town with no figure. Colour is never the only cue: the key lists the ranges and the town table below the map gives every number.
- **Adding a census year's barangay counts:** the 2020 barangay counts come from PSA's PSGC publication datafile (see "Importing figures from PSA OpenSTAT" above). For a later census, import its barangay population the same way, add the year to `CENSUS_DATES` in `src/config/census.ts`, and run `npm run check:data`. Barangays are matched by PSGC code. A barangay that was renamed, split or joined has no earlier count, so it is left out of the fastest-growing ranking (it has no growth figure to rank).
- **Densest barangays** stay "Data pending": the site does not measure barangay areas from the map.
- **Page weight:** the Places tab has its own limit, 14.5 KB gzip, set in `TAB_BUDGETS` in `tests/launch/budget.test.ts` (measured 14,611 bytes on 17 December 2026, rounded up to the next 0.5 KB). No tab page may go above 20 KB; if Places is over its limit, tell whoever looks after the site rather than raising it.

### Adding to the Economy tab (/data-bank/economy/)

The Economy tab shows the size of the economy, growth, income per person, the 16 industries, poverty, the rice and corn harvests, other crops, animals and fish. It also shows the money of the provincial government and the income class.

- **PSA figures come first.** If the Philippine Statistics Authority (PSA) publishes a figure for Quirino, show the PSA figure. Use another source only where PSA has no figure. If another source gives a different value, do not use it. Write it in `docs/checks/economy-tab.md` only.
- **Run the PSA importers.** Run `npm run import:openstat`. One run reads all the PSA OpenSTAT tables, and this includes the economy tables. The economy tables are size of the economy, poverty, crops, animals and fish. The economy part of this importer is in `scripts/openstat-economy.ts`. You can repeat the run safely. It replaces only its own rows. If it prints an error, it has written nothing. Ask someone who can program to read the message.
- **Local government income and spending.** PSA has no figure for the provincial government. We could not read the Bureau of Local Government Finance (BLGF) site on 18 December 2026. So the page uses the two figures that scene.ph shows. The page marks them "not checked by this site".
- **To change the two money figures,** open `data/observations.csv`. Find the two rows for `quirino` with the indicators `lgu_income_php` and `lgu_expenditure_php`. Change the `year` and the `value` (in pesos, with no commas). Keep the source id `scene-economy-2026`. If you find the figures at PSA or BLGF, use that source instead. Add its row to `data/sources.csv` first. The importer does not touch these two rows.
- **Income class.** The page shows the PSA figure as of the 4th quarter of 2023 (3rd class). PSA publishes it in the Philippine Standard Geographic Code (PSGC) datafile. Other pages say "1st class", but the PSA figure comes first. The class can change. When PSA publishes a new datafile, run `npm run import:psgc -- <path to the .xlsx>`. Then check the income class in `data/observations.csv`. Change the year to match the datafile.
- **Check.** Run `npm run check:data`. It must print "Data OK". If it does not, read the message. It names the row and the problem.
- **Page weight.** The Economy tab has its own size limit, 14 KB (14,336 bytes) after gzip compression. `TAB_BUDGETS` in `tests/launch/budget.test.ts` sets the limit. The page measured 14,222 bytes on 18 December 2026. Gzip makes a file smaller for sending, and KB means 1,024 bytes. After you add data, run `npm run test:launch`. If the page is over its limit, do not raise the limit. Tell the owner first.
- **Size limits.** Ask the owner before you raise any size limit. No tab page may go above 20 KB.
- **Record.** The record of how each figure was checked is in `docs/checks/economy-tab.md`.

### Adding to the Land tab (/data-bank/land/)

The rivers, mountains, protected area, river basin and climate type all come from one file, `data/land-features.csv`. Open it with Excel or Notepad and keep the file name (in Excel, save as "CSV UTF-8").

- **A river:** one row with `kind` = `river`, the river's `name`, `value` = its length inside Quirino in km, `whole` = its whole length in km (leave `whole` empty if it is not known; the page then simply leaves that part out), a short `note` in your own words, and the `source` id. Numbers only, no commas or units.
- **A mountain:** one row with `kind` = `peak`, the `name`, `value` = its height in metres (leave it empty if no height is known; the page then says the height is not mapped), a short `note`, and the `source` id.
- **A protected area:** a row with `kind` = `protected_area` for the part inside Quirino (`value` in square kilometres), and a row with `kind` = `protected_area_whole` for the whole landscape.
- **The climate type:** the row with `kind` = `climate_type`. Put the type in `name` (for example `Type III`) and the reason in `note`, in your own words.
- **More than one source for a row:** put all the ids in the `source` cell, separated by `;` with no spaces, for example `scene-land-2026;wikipedia-quirino;peakvisor-quirino`. Every id must already exist in `data/sources.csv`; if one does not, `npm run check:data` stops and names it. Each source shows as its own mark next to the figure.
- **"Not checked by this site":** a short notice on the page that says the figures in that block come from outside pages such as scene.ph or PeakVisor, and this site has not confirmed them against the original. It is page text, not a mark on each row. Each figure still shows its own source marks, so a reader can see where it came from. When you confirm a figure against its original source, add that source's id to the row's `source` cell and record it in `docs/checks/land-tab.md`; ask whoever looks after the site to reword the notice if a whole block has been confirmed. Write notes in your own words, never copy a source's sentences. OpenStreetMap figures keep the credit "© OpenStreetMap contributors, ODbL".
- **Check:** run `npm run check:data`. It must say "Data OK". If it does not, read the message: it names the row and what is wrong. The record of how each figure was checked is in `docs/checks/land-tab.md`.
- **Page weight:** the Land tab has its own limit, 13.5 KB gzip, set in `TAB_BUDGETS` in `tests/launch/budget.test.ts` (measured 13,375 bytes on 17 December 2026, rounded up to the next 0.5 KB). The Sources page has a limit of 10 KB and was near it (about 10,059 of 10,240 bytes) on that date. After adding rows run `npm run test:launch`. If the Land page or the Sources page goes over its limit, tell whoever looks after the site rather than raising the limit. No tab page may go above 20 KB.

## History and culture (data/history.csv)

The History and culture page lists the events that made Quirino a province, and a few celebrations. They come from one file, `data/history.csv`, with one row per entry.

| Column | What to put |
| --- | --- |
| `kind` | `event` or `culture`. No other words are allowed. |
| `date` | For an `event`, the date written YYYY-MM-DD, taken from the text of the law or document itself (its approval date), not from a summary. For `culture`, free text such as "Every 10 September" or "23 July 2022 (the first Bugkalot-Ilongot Day)". |
| `title` | A short plain title. Each title can be used once. |
| `text` | One or two plain sentences that say only what the source says. Put it in quotes if it has a comma. |
| `source` | The `id` of a row in `sources.csv`, for the page you actually opened |

**To add an entry:** open the source and read it. Add a row to `sources.csv` for it (name, the URL of the page you opened, its licence as the page states it, short name). Then add the row here with that `id`. A source used only by `history.csv` is not listed on the Sources page; it is listed under "Sources for this page" on the History and culture page (/history/), and the Sources page has one sentence linking there. A source that also supplies figures is listed on both. Culture entries from news reports may go out of date, so say which year the report is from.

`npm run check:data` stops, and the build with it, when: the file is missing; a `kind` is not `event` or `culture`; a field is empty; a `source` is not in `sources.csv`; an `event` date is not a real date written YYYY-MM-DD; or the same title appears twice. Then run `npm run build` and look at /history/. The page shows event dates written out (18 June 1966) in date order, and culture dates as you wrote them. The note that culture entries come from news reports and may have changed is in `src/pages/history.astro`. The page is in the About menu and in search.

## Featured places (data/stories.csv)

The Featured places page (/places/) shows three to five short cards: a photo, a title, two or three plain sentences and the source. They come from `data/stories.csv`, one row per card.

| Column | What to put |
| --- | --- |
| `id` | A short word for the place, each used once (for example `province-museum`). It is also the link anchor on the page. |
| `title` | The place's name |
| `text` | Two or three plain sentences, in your own words, that say only what the source says. Put it in quotes if it has a comma. |
| `image` | The `id` of a row in `images.csv`. Use ids that start with `place-` (see the photo steps above). |
| `source` | The `id` of a row in `sources.csv`, for the page you actually opened |
| `source_url` | The address of that page (the link shown after "Source:") |

**To add a place:** open the source and read it; leave out anything you cannot find in it. Add a photo from Wikimedia Commons with `scripts/fetch-commons-image.ts` (one request at a time, with a pause; the script refuses a licence that is not free), look at the picture, and write a one-sentence `alt` that says what is visible. Do not use a photo whose main subject is a person or a child. Add a row to `sources.csv` for the source (name, the page you opened, its licence as the page states it, or "No licence stated; attributed to the publisher"). Then add the row here. The tests also check the page text for words the site never uses.

A source used only by `stories.csv` is not listed on the Sources page; it is listed under "Sources for this page" on /places/, and the Sources page has a sentence linking there. A featured place photo is credited next to it on /places/, not in the Photo credits list on the Sources page (that page is close to its page-weight limit). The note that the stories are short summaries is in `src/pages/places.astro`.

`npm run check:data` stops, and the build with it, when: the file is missing; a field is empty; an `image` is not in `images.csv`; a `source` is not in `sources.csv`; or an `id` appears twice. Then run `npm run build` and look at /places/. If a photo is flagged as too heavy by `npm run test:launch` (a file over 200 KB), save it narrower, for example 1280 px wide. The page is in the About menu and in search.

## Barangays

### Where they show

- Each town page has a table of its barangays: population, households and share of the town.
- Each of the 132 barangays has its own page, at an address like `/towns/diffun/aurora-east`, with a small drawing of where it is.
- The barangay map, under **Atlas** in the menu, colours one town's barangays by population.
- The site search finds a barangay by name. Where two towns have a barangay with the same name, the result shows the town too.

You do not make any of these by hand. They are built from the files in `data` and the map shapes.

### Update the population and household figures

1. Run `npm run import:openstat` (see "Importing figures from PSA OpenSTAT" above).
2. Run `npm run check:data`, then `npm run build`.

The site works out the "share of town" itself: the barangay's population divided by the town's, for the same year. If the two are not from the same year, no share is shown.

The importer reads the 2024 census table. A later census is published as a different table, so ask someone who can program to point the importer at it.

If PSA adds, merges or splits a barangay, the importer stops because it expects exactly 132, and the tests expect the same. Ask someone who can program to update it. If PSA only renames a barangay, its web address changes and you need to rebuild the map shapes (below).

### Rebuild the barangay map shapes

The shapes are in `public/geo/barangays/`, one file for each town. You only need to rebuild them after a barangay is renamed or its PSGC code changes, or when a newer set of boundaries is published.

1. Go to https://data.humdata.org/dataset/cod-ab-phl ("Philippines - Subnational Administrative Boundaries", from NAMRIA and PSA, licence CC BY-IGO).
2. Download `phl_admin_boundaries.geojson.zip` (about 120 MB) and unzip it. You need only the file `phl_admin4.geojson` (about 200 MB). Keep it outside the project folder, for example in Downloads.
3. In the project folder run this, with the place where you saved the file (keep the quotes and the `--`):

   ```
   npm run build:barangay-boundaries -- "C:\Users\you\Downloads\phl_admin4.geojson"
   ```

   It matches each barangay by its PSGC code, simplifies the shapes so the pages stay light, and writes the six files. It stops with a message if a barangay cannot be found.
4. If you downloaded a newer release, change the year in the line `export const BOUNDARY_YEAR = 2025;` in `src/lib/barangays.ts`. The site shows that year next to the credit.
5. Run `npm test`, then `npm run build`, and look at the barangay map with `npm run preview`.

The shapes are a guide only, not legal boundaries, and the site says so next to every map.

## Add or replace the home page photo

The photo at the top of the home page, beside the key figure cards, is the file named in the `hero` row of `data/images.csv`. The file itself is in `src/assets/photos/`. The line of text under it is `homeCaption` in `src/config/site.ts`: change it when you change the photo, so it still describes what is shown.

More photos sit in a row under the key figure cards: every row whose `id` starts with `home-` (for example `home-dome`, `home-field`), in the order they appear in the file. Their `title` is shown as the caption, so write it as the place's name. Photos you took yourself use your name as `author`, `CC BY 4.0` with `https://creativecommons.org/licenses/by/4.0/` as the licence, and `https://quirinoataglance.vercel.app/about/` as `source_url`; their credit then reads "Photo: <title> by <author>, CC BY 4.0". Resize a phone photo to about 1200 pixels wide before adding it. The home page has its own size limit of 10 KB (every other ordinary page has 8 KB), so three photos fit there; a fourth may not.

### Which licences are allowed

Only photos that anyone may reuse: **CC BY**, **CC BY-SA**, **CC0** or **Public domain**. Write the licence exactly like these examples: `CC BY 4.0`, `CC BY-SA 4.0`, `CC BY 3.0 IGO`, `CC0`, `Public domain`. CC BY and CC BY-SA need the version number. Anything marked NC (non-commercial) or ND (no changes), "Fair use" or "All rights reserved" is refused. A photo you found on a website or on social media is not free just because you can download it.

### The columns of images.csv

| Column | What to put | Required |
| --- | --- | --- |
| `id` | What the photo is for. The home page photo is `hero`. Use each id once: if two rows say `hero`, only the first is shown | Yes, for the photo to be used |
| `file` | The file name only, such as `home-quirino-letters.jpg`, with no folder. The file must be in `src/assets/photos/` | Yes |
| `title` | The photo's title, shown in the credit | No, but the credit reads oddly without it |
| `author` | Who took it, shown in the credit | Yes |
| `licence` | One of the licences above | Yes |
| `licence_url` | The web address of the licence, starting with `http://` or `https://` | Yes |
| `source_url` | The web address of the page where the photo came from | Yes |
| `alt` | A short description for people who cannot see the photo. Leave it empty if the photo is only decoration | No |

If a value contains a comma, put double quotes around it (Excel does this for you).

### Replace it with a photo from Wikimedia Commons

1. Find a wide (landscape) photo on https://commons.wikimedia.org, at least 1600 pixels wide. Note its file name, which starts with `File:`, for example `File:Quirino 1.jpg`.
2. Open `data/images.csv` and delete the old `hero` row. Keep the first line with the column names. The new row is added on its own line, whatever line endings the file uses.
3. Run this in the project folder, with your own file name and description:

   ```
   npx tsx scripts/fetch-commons-image.ts "File:Quirino 1.jpg" hero hero-river.jpg "Boats on a river below a forested cliff"
   ```

   The four parts are: the Commons file name, the id (`hero`), the name to save the file as (it must end in `.jpg` or `.jpeg`, with no spaces), and the description (`""` for none). The script checks the licence, downloads a copy into `src/assets/photos/` and adds the credit row to `data/images.csv`. It refuses a photo whose licence is not free or that has no author. For some CC0 and public domain photos Commons gives no licence web address: if step 5 says `licence_url is empty`, fill in that column of the new row by hand.
4. If the new file has a different name from the old one, delete the old file from `src/assets/photos/`.
5. Run `npm run check:data`. It must print "Data OK".
6. Run `npm run test:launch`. It builds the site and checks, among other things, that the photo file is not too heavy for a phone. If it fails on the photo, make the file smaller (about 1200 pixels wide is enough) or pick another one.
7. Run `npm run preview` and look at the home page on a wide and a narrow window. The whole photo is shown, with its credit under it.

To list the photos in a Commons category: `npx tsx scripts/fetch-commons-image.ts --category "Category:Quirino Provincial Capitol"`.

### Use your own photo

Only if you took it or have written permission to publish it under one of the licences above. Copy the file (`.jpg`, `.jpeg`, `.png` or `.webp`) into `src/assets/photos/`, change the `hero` row by hand (every required column, including a web page for the licence and one for the source), then do steps 5 to 7.

### Add a photo other than the home page one

Other photos (for example on a town page) are extra rows in `data/images.csv`, with the same columns and the same licence rules as above. Rules the checks enforce (`npm run check:data`):

- Every row's file must exist in `src/assets/photos/`, the licence must be free, and the author must be filled in.
- Each `id` is used once. Only `hero` may have an empty `alt`; every other photo needs a short description.
- Use an id that says where the photo goes, such as `town-cabarroguis` (a photo for that town's page). A town page shows its photo, below the title, when `images.csv` has a row `town-<town id>` (today `town-cabarroguis` and `town-diffun`; the other four towns have none and look as before). Pick a landmark, church, plaza or street scene, not a person. Save the file about 1100 to 1280 pixels wide if the launch test says a size is over 200 KB.
- The site makes three sizes (480, 960 and 1600 pixels wide) and the launch test refuses a photo if any size is over 200 KB or the 480 pixel one is over 60 KB; every photo loads lazily except the town page photo, which is near the top of the page, with its width and height set.
- Do not use a photo whose main subject is a person or a child.

### Where the credit appears

You do not write the credit anywhere else. The site builds it from the row, for example "Photo: Quirino 1 by Richardsmarcelo, CC BY-SA 4.0, via Wikimedia Commons":

- under the home page photo;
- beside the photo on its own page: the Cabarroguis and Diffun town pages and the Featured places page. Those photos are not repeated on the Sources page, which is near its page-weight limit;
- on the Sources page, under "Photo credits", for any other row (today the home page photo);
- beside a town page photo, on that town's page (town photos are not repeated on the Sources page, which is near its page-weight limit);
- the "Photo credits" link at the bottom of every page goes to that list.

If there is no `hero` row, the home page shows the key figure cards across the full width instead.

## The Land and climate page

`/data-bank/land/` (the Land tab, `src/pages/data-bank/land.astro`; the old `/data-bank/environmental` forwards to it) shows the land area, the lowest, average and highest height, that the province is inland and its centre point (this site's own reading of the town outlines, `centrePoint()` in `src/lib/land.ts`), a heights-by-town table and bars, the rivers, mountains, protected area, river basin and climate type from `data/land-features.csv` (one or more source ids in the `source` column, separated by `;`; figures that only scene.ph or PeakVisor give are marked as not checked by this site, and every figure shows its own source marks), monthly rain and temperature estimates (NASA POWER) with a month table, and the "Know your hazards" box. Rainy days still show "Data pending". Which weather indicators it shows is set in `LAND`, `RAIN_MONTHS` and `TEMP_MONTHS` in `src/config/shown.ts`. Each town page also shows its three elevation figures. The page draws its charts at build time, with no chart library; its page-weight limit is set in `TAB_BUDGETS`.

The hazards box shows no figures or ratings of the site's own. It links to Project NOAH (`https://noah.up.edu.ph/know-your-hazards`) and to the geohazard maps page of the Mines and Geosciences Bureau's Cagayan Valley regional office (`https://region2.mgb.gov.ph/geohazard-maps/`). The bureau's national site (mgb.gov.ph) answers scripted requests with a bot challenge, so check any link to it in a browser. To change a link, edit `src/components/HazardsBox.astro`.

## What is still missing

Population, households, the counts, land area, density, province growth rate, household size, urban share, the province age counts, the barangay population and households, the province's economy, poverty and harvest figures, and registered births and deaths (above) are in. Births and deaths appear on the People page and on each town page; infant and maternal deaths are shown for the province (key figures on the People page) and in the People page town table. **Schools stay "Data pending":** this import brings in no school figures (the `osm_schools` row below stays empty until a school source is added). Barangays have no other figures yet. Still empty (`npm run report:pending` gives the exact list): town growth rate, share of province, age shares as percentages (on hold) and town age counts, other text facts, rainy days and the number of rivers, registered voters and public places. Rates, shares and density are not calculated by the site or the import: enter them as published, or as their own indicators with their own source. Household population for 2015 and earlier, and 2010/2000 households, are not imported.

The table below is the original list of what is needed.

Each row names the indicator ids in `data/indicators.csv` that the figures belong to.

| What is needed | Indicator ids | Where it comes from |
| --- | --- | --- |
| Population, households, household size, growth rate, share of province, age groups | `population`, `households`, `persons_per_household`, `population_growth_pa`, `population_share_province`, `age_under15_pct`, `age_15_64_pct`, `age_65plus_pct` | PSA census tables |
| Land area and density | `land_area_km2`, `density_per_km2` | PSA, as published (land area and density are both entered as published, never calculated here) |
| Number of barangays and municipalities (and the PSGC codes in `places.csv`) | `barangay_count`, `municipality_count` | PSGC, published by PSA |
| Economic output and poverty | `gdp_current_php`, `gdp_growth_pct`, `gdp_per_person_php`, `poverty_incidence_pct` | PSA |
| Local government income and spending, income class | `lgu_income_php`, `lgu_expenditure_php`, `income_class_text` | BLGF |
| Provincial capital | `capital_text` | DILG. This is a text fact, which the site cannot yet show: it stays "Data pending" until text facts are supported. The governor, vice governor, representative, mayors and vice mayors are not indicators: see "Elected leaders (data/officials.csv)" above |
| Rainfall and temperature (monthly and yearly) | `rainfall_annual_mm`, `temperature_mean_c`, `rainfall_m01_mm` to `rainfall_m12_mm`, `temperature_m01_c` to `temperature_m12_c` | In: NASA POWER, a satellite-model estimate (`npm run import:climate`) |
| Rainy days | `rainy_days` | No source found yet |
| Registered voters | `registered_voters` | COMELEC |
| Public places: government offices, hospitals, health centres, schools, places of worship, markets, stations and terminals, parks | `osm_government_offices`, `osm_hospitals`, `osm_health_centres`, `osm_schools`, `osm_places_of_worship`, `osm_markets`, `osm_stations_terminals`, `osm_parks` | OpenStreetMap |
| Elevation (lowest, average, highest) | `elevation_lowest_m`, `elevation_average_m`, `elevation_highest_m` | In: Copernicus DEM (`npm run import:elevation`) |
| Number of rivers | `river_count` | No source chosen yet. Pick a published one and record it in `sources.csv` |

Elected leaders are not in the list above: they are kept in `data/officials.csv` (see "Elected leaders (data/officials.csv)" above). For anything else you want to add, first add a row for it to `indicators.csv` (and a matching term in `glossary.csv` if needed), then enter its values.

The town boundaries on the Atlas are already in place (geoBoundaries, 2020), and so are the barangay boundaries (see "Barangays" above). When you add a figure, also add its source to `sources.csv` and the licence to the row.

## If something goes wrong

- `npm run check:data` shows a row number: open the named file and look at that row (the row after the header is row 1).
- `npm run build` fails with a data message: it stopped at the data check. Fix the file and row it names, then build again.
- Need to undo a change: you can restore the file from the project history, or ask whoever set the project up.

## Text checks (ASD-STE100)

All four province tabs (People, Places, Land and Economy) have automatic text checks in their test files. They use `steTabSuite` from `tests/setup/ste.ts`. The checks cover sentence length and a list of phrasal verbs. A person must still read the text for passive voice and grammar.

## Re-reading OpenStreetMap (public places)

`npm run import:osm -- <relation id>` counts, for Quirino province, the government offices, hospitals, health centres, schools, places of worship, markets, stations and terminals, and parks that are mapped on OpenStreetMap, through the Overpass API (`overpass-api.de`), one query at a time with a pause. The relation id is the OpenStreetMap relation of the province boundary; write it in `docs/checks/places-tab.md`. It writes `data/observations.csv` (source `osm-<today>`), a source row, and `data/osm-names.csv` (names of stations, terminals and parks, sorted; unnamed features are counted but not listed). It replaces only its own rows. The tags used per kind are in `src/lib/osm.ts` and in the check file. These counts are what is mapped, not a complete register. The page states the read date, and lists the tags only when the counts come from our own read (the source row points at openstreetmap.org); for the scene.ph rows it says they are scene.ph's counts and not checked. The import refuses an Overpass answer that carries an error remark or has no elements, and writes nothing then. After a re-read, compare with the table in `docs/checks/places-tab.md` and record any difference there. Licence: ODbL, credit "© OpenStreetMap contributors". Overpass is a shared free service: do not run the import more than needed, and if it answers that you are blocked, do not try other ways round it; ask the owner.

The current rows (`osm-2026-09-30`) are scene.ph's counts of the same OpenStreetMap features (not checked against the original), because Overpass refused our request. Running the import replaces them. A re-run replaces the previous OpenStreetMap snapshot: only one is kept.
