# People tab: checks of the new numbers

Checked on 13 December 2026. Every number below was read by us in the original publication, never taken from scene.ph. scene.ph's values come only from the design notes (Appendix A of `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md` and the inventory made from it) and are used only to compare. Where the notes carry no scene figure, the result says so; that is not a match.

Results: `match` (our value equals scene's), `differs`, `not reachable` (original source could not be read, so the value is not in `data/`), `no scene figure` (read in the original source; the notes hold no scene figure to compare).

## To decide

1. **Rank among all provinces: held back (differs).** The PSA 2024 table (OpenSTAT `PO_2024/0191A6DTHP8.px`, "Total Population, Household Population, Number of Households and Average Household Size by Region, Province, and Highly Urbanized City: Philippines, 2024") lists 84 rows that are not highly urbanized cities: the 82 provinces, Pateros (a Metro Manila municipality, not a province) and "Special Geographic Area" (214,703 people), which is footnoted `8**`; the table's notes say `** Not a Province/HUC`. Its other notes say "Population counts for the provinces exclude the counts of Highly Urbanized Cities" (so Metro Manila's cities and the other highly urbanized cities are not provinces in this table). Counting only the 82 real provinces, ranked by total population, Quirino (210,841) is **73rd of 82**. scene.ph says 74th of 83, which appears to count the Special Geographic Area as a province. Both numbers are left out of `data/` (indicators `population_rank_ph` and `province_count_ph` exist but have no values, so the page will say "Data pending"). The owner can choose to publish "73rd of 82" with the note that the table's own footnote excludes the Special Geographic Area; the table is PSA's own classification.
2. **People living in households, 2015, and households 2015: resolved on 14 December 2026 (match).** Found in PSA's own "2015 Census of Population: Census Facts and Figures" (June 2018), read in the Internet Archive copy of 26 July 2020 (psa.gov.ph answers 403). Both are now in `data/` (source `psa-census-facts-2015`); see the Figures table. Nothing to decide.
3. **PSA licence (report only; no licence text was changed).** PSA's terms of use say the statistical tables are Creative Commons Attribution (CC BY). Exact wording is quoted below. Our sources still say "No licence stated by PSA; attributed to PSA", and the new PSA source rows use that same wording for consistency. The owner decides whether to correct every PSA source row. Two cautions: the page was read from the Internet Archive copy taken on 21 November 2026 (psa.gov.ph answered 403 to our request), and the terms say they cover material "on this site", so the OpenSTAT site's own terms were not read.
4. **The 1939 to 1995 counts come from a copy held by the Internet Archive.** The workbook (item `PhilippinesCensusofPopulationLGUs19032007`) is PSA's 2007 census Table 1; the item lists the Philippine Statistics Authority as creator but a private person uploaded it in 2017. PSA's own copy could not be reached (psa.gov.ph 403). Reasons to trust it: the 2000 and 2007 figures in it (148,575 and 163,610) equal the PSA OpenSTAT figures already in `data/`; and the six towns add up to the province in 1960 (24,266), 1990 (114,132) and 1995 (131,119). Owner may prefer to keep these counts out until PSA's own file is seen.
5. **Glossary:** `/glossary/` is at 8,171 of 8,192 bytes, so only one glossary entry was added (`household_population`). The two rank indicators point at the existing `population` entry. If a precise "rank" entry is wanted, the glossary page budget needs the owner.
6. Proclamation No. 973 (declaring the 2024 counts) was not opened. The 2024 numbers come from PSA's OpenSTAT 2024 census tables.
7. **Growth a year in the census table: which formula (owner's choice).** PSA has used two formulas. Its earlier releases use the geometric rate, ((later / earlier) ^ (1 / t) − 1) × 100; its 2024 release uses the exponential rate, ln(later / earlier) / t × 100. Here t is the years between the two census dates (days / 365.25). The page uses the exponential rate for every row and says that this site works it out. The two give (four decimals; the page shows two):

   | Period | Exponential (page now) | Geometric | PSA published | scene.ph |
   |---|---|---|---|---|
   | 1995 to 2000 | 2.6790 | 2.7152 | not in our data | 2.71 |
   | 2000 to 2007 | 1.3296 | 1.3385 | not in our data | not in notes |
   | 2007 to 2010 | 2.8178 | 2.8578 | not in our data | not in notes |
   | 2010 to 2015 | 1.2713 | 1.2794 | 1.28 | not in notes |
   | 2015 to 2020 | 1.5910 | 1.6038 | 1.60 | not in notes |
   | 2020 to 2024 | 0.8118 | 0.8151 | 0.81 | 0.81 |

   The owner chooses: (a) keep one method for every row, as now (exponential); (b) switch to the geometric rate to match PSA's older figures; (c) show PSA's published rates where they exist (2015, 2020, 2024 rows) and this site's rate for the others. The code stays exponential until he decides. Growth is not shown for the rows whose earlier census is before 1975 (the province was created in 1971; earlier counts cover other areas).
8. **Counts before 2000.** The page says these cover the area as it was then and that in 1939 only the Maddela area had people counted (row 1939 above). The 1948 count (2,520) is lower than 1939's; the workbook row does not say which places it covers, so the page says nothing more about 1948.

## Terms of use of PSA (quoted)

Page: https://psa.gov.ph/terms-of-use, read in the Internet Archive copy `web.archive.org/web/20261121193559/https://psa.gov.ph/terms-of-use`.

> The statistical tables (or datasets) including documents (collectively as material) on this site are classified under Open Data with Creative Commons Attribution License (cc-by). This means that you are free to share (copy and redistribute) the material in any medium or format; remix, transform and build upon the material for any purpose, non-commercial and even commercially under the following conditions:
> 1. Attribution - you must give appropriate credit by acknowledging the Philippine Statistics Authority (PSA) or the source agency as indicated in the datasets, provide a link to this page, and indicate if changes were made. You may do so in any reasonable manner, but not in any way that suggests the PSA or the source agency endorses you or your use. In addition, all technical notes or explanations needed for better understanding the data should be incorporated.
> 2. No additional restrictions - you may not apply legal terms or technological measures that legally restrict others from doing anything the license permits.

Footer of the same page: "All data and content on this website are licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) License, unless otherwise stated."

## How the sources were read

- **PSA OpenSTAT** (`https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1A/...`), the same interface `scripts/import-openstat.ts` uses: tables `PO_2024/0191A6DTHP8.px` (provinces 2024), `PO_2024/0021A6DTPH1.px` (Cagayan Valley 2024), `PO_2024/0201A6DPAG0.px` (household population by age group and sex 2024), `PO_2020/0011A6DPHH0.px` (2020), `PO_2024/0211A6DAPG0.px` (census dates in column titles). Downloaded as CSV; notes read from the `px` form of the tables.
- **PSA 2007 Census of Population, Table 1, "Population Enumerated in Various Censuses ... 1903 to 2007"**: Internet Archive item `PhilippinesCensusofPopulationLGUs19032007`; files "Region 2 Cagayan Valley Philippines Census of Population 1903 - 2007.xls" (sheet "Region 2", row "QUIRINO", and sheet "Quirino", row 10) and "Philippines Census of Population 1903 - 2007.xls" (sheet "By_Province", row 34). The three places agree for every year used.
- **COMELEC**, "Data on the Number of Registered Voters by Single-Year Age and Sex, May 12, 2025 National, Local and BARMM Parliamentary Elections, Based on Data from EBAD as of January 23, 2025", file `02072025_DataNumRegVote_AgeSex.xlsx` linked from `https://comelec.gov.ph/?r=2025NLE/Statistics`, sheet `RV_Province`, row 27 "QUIRINO", and again sheet `RV_City-Mun`, row 360. curl got HTTP 403 from comelec.gov.ph; the file was served to the web fetch tool and read from that download. The single ages 18 to 59 and "60 and above" were added into five bands by us (check: bands add up to the all-ages row, and male plus female equals both sexes for every age). A second COMELEC workbook (`CONSOLIDATED_2025_Number_Of_Registered_Voters.xlsx`, Internet Archive copy of 18 August 2025, sheet "NLE", Quirino row) gives the same total, 130,307, and the six towns add up to it (19,431 + 21,631 + 32,761 + 26,037 + 19,251 + 11,196).
- Census dates: the header rows of the 1903 to 2007 workbook (Jan. 1, Oct. 1, Feb. 15, May 6, May 1, May 1, May 1, Sept. 1, May 1, Aug. 1 for 1939 to 2007) and the column titles of table `PO_2024/0211A6DAPG0.px` (01 May 2010, 01 August 2015, 01 May 2020, 01 July 2024). All 14 dates equal the plan's list and are in `src/config/census.ts`.

## Figures

| Figure | Our value | scene.ph | Source and where in it | Result |
|---|---|---|---|---|
| Quirino population 1939 (1 Jan 1939) | 3,923 | 3,923 | 1903-2007 workbook, sheet "Region 2" row QUIRINO, column 1939 (also sheets "Quirino" and "By_Province"). Only Maddela had people counted then; the province did not yet exist | match |
| Quirino population 1948 (1 Oct 1948) | 2,520 | 2,520 | same row, column 1948 | match |
| Quirino population 1960 (15 Feb 1960) | 24,266 | 24,266 | same row, column 1960 (four towns add up to it) | match |
| Quirino population 1970 (6 May 1970) | 49,767 | not in notes | same row, column 1970 | no scene figure |
| Quirino population 1975 (1 May 1975) | 65,763 | not in notes | same row, column 1975 | no scene figure |
| Quirino population 1980 (1 May 1980) | 83,230 | not in notes | same row, column 1980 | no scene figure |
| Quirino population 1990 (1 May 1990) | 114,132 | not in notes | same row, column 1990 (six towns add up to it) | no scene figure |
| Quirino population 1995 (1 Sept 1995) | 131,119 | not in notes | same row, column 1995 (six towns add up to it) | no scene figure |
| Batanes population 2024 | 18,937 | 18,937 | PSA 2024 table `0191A6DTHP8.px`, row "Batanes", column Total Population (same in `0021A6DTPH1.px`) | match |
| Cagayan population 2024 | 1,284,676 | 1,284,676 | same table, row "Cagayan" | match |
| Isabela population 2024 | 1,733,048 | 1,733,048 | same table, row "Isabela" | match |
| Nueva Vizcaya population 2024 | 530,106 | 530,106 | same table, row "Nueva Vizcaya" | match |
| Quirino household population 2024 | 210,616 | 210,616 | same table, row "Quirino", column Household Population (also `0021A6DTPH1.px`; also the "All Ages" row of the age table) | match |
| Quirino household population 2020 | 203,530 | 203,530 | PSA 2020 table `PO_2020/0011A6DPHH0.px`, row "Quirino", column Household Population | match |
| Quirino household population 2015 | 188,724 | 188,724 | PSA, 2015 Census of Population: Census Facts and Figures (June 2018), Quirino page (PDF page 66, printed page 58), row "Household population", column 2015 | match |
| Quirino households 2015 | 43,506 | 43,506 | same page, row "Number of households", column 2015 | match |
| Quirino people per household 2015 | 4.3 (worked out by the page: 188,724 / 43,506 = 4.338) | 4.3 | same page, row "Average household size", column 2015, prints 4.34; not entered, the page works it out from the two counts | match |
| Rank among provinces, 2024 | left out | 74th | PSA 2024 table `0191A6DTHP8.px`; ours would be 73rd (see To decide 1) | differs |
| Number of provinces in the table, 2024 | left out | 83 | same table; ours would be 82 (the 83rd row is "Special Geographic Area", marked "Not a Province/HUC") | differs |
| Age by sex 2024, under 5 | men 8,301, women 7,668 (15,969) | 8,301 / 7,668 (15,969) | PSA 2024 table `PO_2024/0201A6DPAG0.px`, row "Quirino", age group "Under 5" | match |
| Age by sex 2024, 10 to 14 | men 10,825, women 9,941 (20,766) | 10,825 / 9,941 (20,766) | same table, age group "10 - 14" | match |
| Age by sex 2024, all ages | men 108,457, women 102,159 | 108,457 / 102,159 | same table, age group "All Ages" | match |
| Age by sex 2024, other 16 bands | in `data/age-sex.csv` | not in notes | same table, one row per five-year group; men plus women equals the table's "Both Sexes" in every band | no scene figure |
| Age bands add up to household population | 210,616 = 210,616 | n/a | sum of all 18 bands equals household population 2024 above; now enforced by `check:data` | match |
| Registered voters 2025: total, men, women | 130,307; 67,618; 62,689 | 130,307; 67,618; 62,689 | COMELEC workbook, sheet RV_Province row 27, "All Ages" (list of 23 January 2025) | match |
| Voters 18 to 24 | 21,778 (men 11,018, women 10,760) | 21,778 | ages 18 to 24 added up, same row | match |
| Voters 25 to 34 | 30,623 (15,992; 14,631) | 30,623 | ages 25 to 34 added up | match |
| Voters 35 to 49 | 36,363 (19,934; 16,429) | 36,363 (19,934 / 16,429) | ages 35 to 49 added up | match |
| Voters 50 to 59 | 18,935 (10,025; 8,910) | 18,935 | ages 50 to 59 added up | match |
| Voters 60 and over | 22,608 (10,649; 11,959) | 22,608 | column "60 Years Old & Above" | match |
| Voters, men and women of bands other than 35 to 49 | in `data/voters.csv` | not in notes | same row | no scene figure |
| Census dates (14) | in `src/config/census.ts` | not in notes | workbook header rows and OpenSTAT column titles (see above) | no scene figure |

Counts (table rows): 22 match, 2 differs, 0 not reachable, 8 with no scene figure to compare (several rows cover more than one number).

The same Census Facts and Figures page gives the 2015 total population as 188,991, which equals the figure already in `data/` (PSA OpenSTAT).

Existing figures left as they were: 2000, 2007, 2010, 2015, 2020 and 2024 population, households 2020 and 2024.

## Government

Checked on 14 December 2026. Governor Dakila Cua died on 15 September 2026. Under the Local Government Code (Republic Act 7160, section 44, permanent vacancy), the vice governor becomes governor and the highest-ranking member of the provincial board becomes vice governor. The news reports below describe exactly this; none of them cites the section number.

- **Governor: Julius Caesar S. Vaquilar** (the vice governor elected in 2025, listed by Rappler as "Jojo Vaquilar"), sworn in on Thursday 17 September 2026. Source: Manila Bulletin, "Vaquilar sworn in as Quirino governor", Freddie Lazaro, 18 September 2026, https://mb.com.ph/2026/09/18/vaquilar-sworn-in-as-quirino-governor ("Vice Gov. Julius Caesar S. Vaquilar was sworn in as governor of Quirino on Thursday, Sept. 17"; Cua "died on Sept. 15"). Also read: Inquirer, "Cua's remains arrive in Quirino; Vaquilar takes oath as governor", Villamor Visaya Jr., 18 September 2026, https://newsinfo.inquirer.net/2307477/cuas-remains-arrive-in-quirino-vaquilar-takes-oath-as-governor (he "automatically assumed the post on Wednesday" and took his oath on Thursday); Daily Tribune, "Quirino mourns passing of Gov. Dax Cua at 48", Aldwin Quitasol, 16 September 2026, https://tribune.net.ph/2026/09/16/quirino-mourns-passing-of-gov-dax-cua-at-48 (Julius Caesar "Jojo" Vaquilar "is set to succeed him"; "The highest-ranking member of the Sangguniang Panlalawigan will succeed Vaquilar as vice governor"). This agrees with what the site owner said on 13 December 2026.
- **Vice governor: Lilybeth H. Yogyog**, "senior provincial board member, was inducted as vice governor" (Manila Bulletin); "First-ranked board member Lilybeth Yogyog also took her oath as vice governor on Thursday" (Inquirer).
- `data/officials.csv` keeps one row per place and office (docs/UPDATING.md), so the governor and vice governor rows were changed in place: source `mb-2026-quirino-governor`, `as_of` 2026-09-17, the day the person was sworn in. The Government page credits that source with "sworn in 17 September 2026" (not "results of") and says: "Governor Dakila Cua died on 15 September 2026. Under the Local Government Code, Vice Governor Julius Caesar S. Vaquilar became governor, and Lilybeth H. Yogyog, the senior provincial board member, became vice governor. Their parties are those of the May 2025 early election results." followed by "The other leaders were elected on 12 May 2025; …". The page lede is now "Who leads the province and its six towns." and the menu label is "Leaders". Town pages credit only their own leaders, so none of this shows there.
- **Parties: both from the May 2025 Rappler early results** (`rappler-2025-quirino`, results of 15 May 2025), not from the Manila Bulletin article, which names no party: "VAQUILAR, JOJO (PFP)", Vice Governor; "YOGYOG, LILYBETH (IND)", Board Member, 1st District, rank 1, 34,796 votes. `officials.csv` has one source per row, so the party cannot carry its own source; the page says so in the sentence above, and this file records it.
