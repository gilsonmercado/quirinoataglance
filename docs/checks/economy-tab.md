# Economy tab: checks of the new numbers

Checked on 18 December 2026. Results: `match`, `differs`, `single source`, `not reachable`.

**Rule (owner, 18 December 2026): where PSA publishes a figure for Quirino, the stored figure is the PSA figure.** Another source is stored only where PSA has none. A different value from another source is recorded here only. Source and label text is in ASD-STE100.

## How the sources were read

Each source was downloaded once with curl into its own new directory. Each number was searched in the raw text before it was stored.

- **PSA OpenSTAT** (PXWeb API, `https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/...`), csv and px formats. Reached. The tables are listed in the next section. `npm run import:openstat` reads the same tables and checks the title and unit of each.
- **DA (Regional Field Office 02 and bureaus)**: not used. PSA OpenSTAT publishes every farm figure for Quirino that the tab needs, so no DA figure is stored.
- **BLGF** `https://blgf.gov.ph/lgu-fiscal-data/` (and `https://blgf.gov.ph/`, `https://blgf.gov.ph/lgu-profile/`, `https://blgf.gov.ph/lgu-finances/`): **not reachable** (HTTP 403 on 18 December 2026). No workaround tried.
- **DOF** `https://www.dof.gov.ph/` and `https://www.dof.gov.ph/department-order-no-074-2024/`: **not reachable** (HTTP 403).
- **PSA PSGC page** `https://psa.gov.ph/classification/psgc` and the file `https://psa.gov.ph/system/files/scd/PSGC-4Q-2023-Publication-Datafile.xlsx`: **not reachable** (HTTP 403, a challenge page). The Internet Archive copy of 23 January 2024 of that file is reachable. The repository already reads it (`scripts/import-psgc.ts`). It was read for the income class only.
- **PSA OpenSTAT, local government tables** (Philippine Statistical Yearbook, tables 15.4, 15.10, 15.11): reached. They hold national totals (15.10, 15.11) or the National Tax Allotment by province (15.4). None gives the income or spending of the Quirino provincial government. So PSA has no such figure.
- **scene.ph** `https://scene.ph/atlas/quirino`: one page, downloaded once (HTTP 200, 830,975 bytes). Read for the Economy part ("Life & Economy" and "What it grows, raises and catches"). Used for comparison, and as the fallback for the two local government money figures.
- **Wikipedia** `https://en.wikipedia.org/wiki/Quirino`: one page, HTTP 200, read only for the income class comparison. Nothing is stored from it.

## PSA OpenSTAT tables used

| Use | Table (path under `/DB/`) | Title (from the table) |
|---|---|---|
| GDP, growth, per person, industries | `2A/PPA/0012A5FPPA0.px`, `0032A5FPPA2.px`, `0092A5FPPA8.px`, `0022A5FPPA1.px` | Provincial Product Accounts (already stored; re-checked) |
| Poverty share, line, margin | `1F/FY/0031F3DF020.px` | Table 2. Annual Per Capita Poverty Threshold and Poverty Incidence Among Population with Measures of Precision, by Region and Province: 2018, 2021, and 2023 |
| Poverty (whole numbers, same values) | `1F/FY/0041F3DF02A.px` | Table 2a. ... by Region, Province and Highly Urbanized Cities |
| Rice and corn | `2E/CS/0012E4EVCP0.px` | Palay and Corn: Volume of Production in Metric Tons ... 1987-2026 |
| Other crops | `2E/CS/0072E4EVCP1.px`, `0072E4EVCP2.px`, `0082E4EVCP3.px` | Non-Food and Industrial Crops / Fruit Crops / Vegetables and Root Crops: Volume of Production |
| Livestock and poultry | `2E/LP/INV/NEW/0022E4FINL5.px`, `0032E4FINS0.px`, `0042E4FINC2.px`, `0052E4FIND2.px` | Livestock / Swine / Chicken / Duck: Inventory by ... Province, and Quarter, 2010-2026 |
| Fish | `2E/FS/0132E4GVFP1.px` | Fisheries: Volume of Production by Geolocation, Subsector, Year and Quarter |

The poverty table `0041F3DF02A` (Table 2a) has the same Quirino values as `0031F3DF020` but rounded to whole numbers (13, 9, 10 for the share). The stored share (10.2) comes from `0031F3DF020`, which gives one decimal.

## Stored values (raw-text check)

"Quote" is the number as it stands in the raw file (csv row for "Quirino"). "scene.ph" is the number in scene.ph's text.

| Item | Our value | Quote in PSA raw file | scene.ph text | Source id | Result |
|---|---|---|---|---|---|
| GDP 2025 | 28,506 PHP million | `28505750.3105572` (thousand pesos) | "₱28.5 billion" | psa-openstat-ppa-2025 | match |
| GDP growth 2025 | 6.298% | `6.298219936768820` | "6.3%" | psa-openstat-ppa-2025 | match |
| GDP growth 2020 | -5.622% | `-5.621724074584310` | not on the page | psa-openstat-ppa-2025 | single source |
| GDP per person 2025 | 134,518 PHP | `134517.5583643950` | "₱134,518" | psa-openstat-ppa-2025 | match |
| Poverty share 2023 | 10.2% | `10.2` (also 12.6 for 2018, 9.1 for 2021) | "10.2% of people" | psa-openstat-poverty-2023 | match |
| Poverty line 2018, 2021, 2023 | 23,580; 27,060; 29,189 PHP | `23580,27060,29189` | "₱29,189 a person" (2023) | psa-openstat-poverty-2023 | match |
| Poverty margin, lower limit 2018, 2021, 2023 | 10; 7; 8 | `10,7,8` (columns "95% Confidence Interval (Lower Limits)") | "7.5%" (2023) | psa-openstat-poverty-2023 | differs in rounding (see below) |
| Poverty margin, upper limit 2018, 2021, 2023 | 15; 12; 13 | `15,12,13` (columns "95% Confidence Interval (Upper Limits)") | "12.9%" (2023) | psa-openstat-poverty-2023 | differs in rounding (see below) |
| Rice (palay) harvest 2025 | 113,403.47 t | `Palay ... 2025 Annual 113403.47` | "113,403" | psa-openstat-crops | match |
| Corn harvest 2025 | 174,810.73 t | `Corn ... 2025 Annual 174810.73` | "174,811" | psa-openstat-crops | match |
| Banana 2025 | 49,083.97 t | `49083.97` | "Banana 49,084" | psa-openstat-crops | match |
| Cassava (fresh tubers) 2025 | 32,854.55 t | `32854.55` | "Cassava 32,855" | psa-openstat-crops | match |
| Coconut (with husk) 2025 | 2,563.70 t | `2563.70` | "Coconut 2,564" | psa-openstat-crops | match |
| Mango 2025 | 1,411.94 t | `1411.94` | "Mango 1,412" | psa-openstat-crops | match |
| Squash fruit 2025 | 1,153.71 t | `1153.71` | not listed | psa-openstat-crops | single source |
| Gabi (taro) 2025 | 984 t | `984.00` | not listed | psa-openstat-crops | single source |
| Mandarin 2025 | 588.28 t | `588.28` | not listed | psa-openstat-crops | single source |
| Avocado 2025 | 586.25 t | `586.25` | not listed | psa-openstat-crops | single source |
| Swine on 1 Jan 2026 | 33,063 | `2026 01 Jan = 33063` | "Swine 33,063" | psa-openstat-animals-fish | match |
| Carabao on 1 Jan 2026 | 20,904 | `20904` | "Carabao 20,904" | psa-openstat-animals-fish | match |
| Goat on 1 Jan 2026 | 12,827 | `12827` | "Goat 12,827" | psa-openstat-animals-fish | match |
| Cattle on 1 Jan 2026 | 11,124 | `11124` | "Cattle 11,124" | psa-openstat-animals-fish | match |
| Chicken on 1 Jan 2026 | 613,534 | `613534` | "Chicken 613,534" | psa-openstat-animals-fish | match |
| Duck on 1 Jan 2026 | 88,708 | `88708` | "Duck 88,708" | psa-openstat-animals-fish | match |
| Fish farming (aquaculture) 2025 | 764.39 t | `764.39` | "Fish farming 764" | psa-openstat-animals-fish | match |
| Municipal fishing 2025 | 413 t | `413.00` (all inland; the marine row has no figure) | "Municipal fishing 413" | psa-openstat-animals-fish | match |
| Local government income FY 2025 | 2,200,000,000 PHP | not in PSA | "₱2.2 billion" | scene-economy-2026 | scene.ph only, not checked by this site |
| Local government spending FY 2025 | 1,400,000,000 PHP | not in PSA | "₱1.4 billion" | scene-economy-2026 | scene.ph only, not checked by this site |
| Income class | 3 (2023) | PSA PSGC 4Q 2023: `3rd` | "1st class" | psa-psgc-4q-2023 | differs (see below); PSA figure stored |

The latest GDP, growth, per person and poverty share in the data match PSA and scene.ph. The importer also found no change in any figure that was already stored: after the run, no existing observation changed.

## To decide

1. **Income class (decided by the controller, 18 December 2026: PSA figure stored).** Stored as `income_class` = 3, year 2023, source `psa-psgc-4q-2023` (Internet Archive copy of the PSA PSGC datafile, 4th quarter 2023). Exact quote from the xlsx row: `["0205700000","Quirino","025700000","Prov","","","3rd",...,"188991","","203828"]`, column "Income Classification" = "3rd". scene.ph says "1st class" and Wikipedia says "1st provincial income class": these **differ** from PSA. The PSA figure is as of the 4th quarter of 2023, and the class may have changed since. `income_class_text` stays defined and pending.
2. **Poverty margin.** PSA publishes the limits as whole numbers (8 and 13 for 2023). scene.ph shows 7.5% to 12.9%. These come from the share (10.2) and the standard error (1.4): 10.2 - 1.96 x 1.4 = 7.5, 10.2 + 1.96 x 1.4 = 12.9. The stored figures are the PSA ones. The page shows "8% to 13%".
3. **Local government money.** Neither PSA nor BLGF (403) could be read. The two figures come from scene.ph and carry its rounding (0.1 billion pesos).
4. **Sources page size.** The Sources budget is now 12,288 B gzip (owner approved 18 December 2026). The page measures about 10,317 B in the build used for this check. It was about 10,059 B before the Economy rows. The new rows (animals and fish; scene.ph economy) and the longer poverty and crops names use the difference.
5. **Glossary.** No glossary entry was added, because the glossary page (8,141 B of 8,192 B) has no room. The new indicators have an empty `glossary_id`. `tests/reference-pages.test.ts` holds an allowlist of these indicators. The test fails if an id on the list is missing from `data/indicators.csv` or has a `glossary_id`. It also fails if any other indicator has no `glossary_id`.

## Choices in the farm lists

- **Crops:** the biggest 8 by volume in 2025 across the three PSA crop tables. Rows that are a variety (names such as "Banana Saba", "Coconut Young") and by-products (such as banana blossom, leaves, tops, pith) are left out, because the whole crop has its own row. Rice and corn keep their own indicators. Next in size after the 8: Santol 536.98 t, Sitao 502.99 t, Eggplant 458.14 t.
- **Livestock and poultry:** the count on 1 January 2026 (all farm types together: the "TOTAL" row). A newer count (1 April, 1 July, 1 October 2026) is in the table. The 1 January count is the one scene.ph shows, and the stored year has no day, so the earlier date is used for all six animals.
- **Fish:** the two parts of the total, aquaculture (764.39 t) and municipal fishing (413.00 t). Their sum is the PSA total (1,177.39 t). The importer checks this.

## Validation

- Every indicator in `data/observations.csv` has a row in `data/indicators.csv`, and every source id exists (`tests/economy-data.test.ts`).
- The share lies inside its margin for 2018 (10 to 15 around 12.6), 2021 (7 to 12 around 9.1) and 2023 (8 to 13 around 10.2). The importer stops if not.
- At most 8 products in each farm group in the newest year (8 crops, 6 animals, 2 fish).
- No run of 5 or more words is shared between our new labels or source names and the scene.ph text (only the URL matches).
- `npm run check:data`: Data OK.

## Final status (18 December 2026)

One line for each figure on the page: the figure, its source and its status.

- Size of the economy (GDP) 2025, 28,506 PHP million: PSA OpenSTAT (`psa-openstat-ppa-2025`). Checked against PSA.
- Growth 2025 (6.3%) and 2020 (-5.6%): PSA OpenSTAT (`psa-openstat-ppa-2025`). Checked against PSA. The 2020 figure is below zero and the page draws it below zero.
- Size of the economy per person 2025, 134,518 PHP: PSA OpenSTAT (`psa-openstat-ppa-2025`). Checked against PSA.
- The 16 industries, newest year: PSA OpenSTAT (`psa-openstat-ppa-2025`). Checked against PSA. The importer checks that they add up to the total.
- Share of people below the poverty line 2018, 2021, 2023 (12.6%, 9.1%, 10.2%) and the poverty line: PSA OpenSTAT (`psa-openstat-poverty-2023`). Checked against PSA. The page shows the PSA margin (8% to 13% for 2023).
- Rice (palay) and corn harvests, 1987 to 2025: PSA OpenSTAT (`psa-openstat-crops`). Checked against PSA.
- Other crops 2025 (banana, cassava, coconut, mango, squash, gabi, mandarin, avocado): PSA OpenSTAT (`psa-openstat-crops`). Checked against PSA. Where scene.ph lists the same product, the value matches. No DA figure is used.
- Animals on 1 January 2026 (swine, carabao, goat, cattle, chicken, duck) and fish 2025 (aquaculture, municipal fishing): PSA OpenSTAT (`psa-openstat-animals-fish`). Checked against PSA.
- Local government income FY 2025 (2.2 billion PHP) and spending FY 2025 (1.4 billion PHP): scene.ph (`scene-economy-2026`). The page marks both figures "not checked by this site". The page does not say why PSA and BLGF figures are missing. This record says so: PSA has no figure, and BLGF could not be read (HTTP 403).
- Income class, 3rd, 2023: PSA PSGC 4th quarter 2023 (`psa-psgc-4q-2023`). Checked against PSA. It differs from scene.ph and Wikipedia ("1st class"). The PSA figure is shown.
- Page size: 14,222 bytes gzip against a limit of 14,336 bytes.
