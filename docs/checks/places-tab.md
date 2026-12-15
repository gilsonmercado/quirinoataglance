# Places tab: checks of the new numbers

Checked on 15 December 2026. Every number below was read by us in the original publication, never taken from scene.ph. scene.ph's values come only from the design notes and are used only to compare.

Results: `match`, `differs`, `not reachable`, `no scene figure`.

## To decide

1. **Barangay growth 2020 to 2024 stays "Data pending".** PSA's barangay counts for 2020 were not reachable on OpenSTAT. We read the OpenSTAT API listings of `1A/PO_2020` (six tables, all province level), `1A/PO_2015`, `1A/PO_2010`, `1A/PO_2024` (barangay tables are 2024 only) and every table under folders `1A`, `1G`, `3E`, `3D`, `1D` and `3S` (about 608 tables): none gives 2020 population by barangay. PSA's own PSGC publication (psa.gov.ph) answers HTTP 403. No barangay 2020 row is in `data/`; no unmatched barangays exist because none were imported. Reading an Internet Archive copy of PSA's publication was asked for, but the permission system refused it, and an approval passed on by another agent is not the owner's own approval, so it was not tried again. If the owner allows it, the barangay import can follow (match by PSGC code, a barangay with no match gets no 2020 row and is listed here).
2. **Diffun growth differs in the second decimal (0.90 against 0.91).** See the Figures table: scene's 0.91 matches the geometric rate; the page's rate (the same as the People tab, exponential) gives 0.90. This is the People tab's open question 7 (which formula), not a new one.

## How the sources were read

- **PSA OpenSTAT** table `PO_2024/0221A6DLPD0.px`, "Population, Land Area, Population Density, and Percent Change in Population Density by Region, Province/Highly Urbanized City, and City/Municipality: 2015, 2020, and 2024", column "2020 Population" (census of 1 May 2020), downloaded as CSV through the API used by `scripts/import-openstat.ts`. The six towns are matched to `data/places.csv` by PSGC code (codes from the table's json-stat2 metadata; the table repeats town names from other provinces, so names are not used). The importer stops unless exactly six towns match and the towns add up to the province.

## Figures

| Figure | Our value | scene.ph | Source and where in it | Result |
|---|---|---|---|---|
| Aglipay population 2020 | 30,714 | not in notes | table above, row Aglipay (PSGC 0205701000) | no scene figure |
| Cabarroguis population 2020 | 33,533 | not in notes | same, PSGC 0205702000 | no scene figure |
| Diffun population 2020 | 56,102 | not in notes | same, PSGC 0205703000 | no scene figure |
| Maddela population 2020 | 40,943 | not in notes | same, PSGC 0205704000 | no scene figure |
| Saguday population 2020 | 17,137 | not in notes | same, PSGC 0205705000 | no scene figure |
| Nagtipunan population 2020 | 25,399 | not in notes | same, PSGC 0205706000 | no scene figure |
| Six towns added up, 2020 | 203,828 | n/a | 30,714 + 33,533 + 56,102 + 40,943 + 17,137 + 25,399 = 203,828, equal to the province row (and to the 2020 table `PO_2020/0011A6DPHH0.px`) | match |
| Diffun growth a year 2020 to 2024 | 0.90 (exponential: ln(58,254 / 56,102) / 4.16 years, 1 May 2020 to 1 July 2024; 0.9033 before rounding) | 0.91 | worked out by us from the two counts with `annualGrowth` and `CENSUS_DATES`. The geometric rate gives 0.9086, which rounds to 0.91 | differs (formula, see To decide 2) |

Other towns' growth 2020 to 2024 by the page's formula (not compared): Aglipay 0.68, Cabarroguis 0.83, Maddela 0.54, Saguday 1.00, Nagtipunan 1.06; province 0.81 (equals PSA's published 0.81).

Counts: 1 match, 1 differs, 0 not reachable, 6 with no scene figure to compare.
