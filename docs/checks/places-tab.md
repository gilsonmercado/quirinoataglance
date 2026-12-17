# Places tab: checks of the new numbers

Checked on 15 December 2026. Every number below, except those in the OpenStreetMap section, was read by us in the original publication, never taken from scene.ph. The OpenStreetMap counts are scene.ph's, not checked by us. scene.ph's values come only from the design notes and are used only to compare.

Results: `match`, `differs`, `not reachable`, `no scene figure`.

## To decide

1. **Resolved: barangay 2020 counts are imported.** OpenSTAT has no barangay table for 2020, so they come from PSA's Philippine Standard Geographic Code (PSGC) publication datafile, 4th quarter 2023 (dated 31 December 2023), read in the Internet Archive copy captured 23 January 2024 (`https://web.archive.org/web/20240123092243/https://psa.gov.ph/system/files/scd/PSGC-4Q-2023-Publication-Datafile.xlsx`; the owner approved that copy). Sheet "PSGC", column header (verbatim) "2020 Population", next to "2015 Population" and "Urban / Rural (based on 2020 CPH)": the count of the 2020 Census of Population and Housing. Rows are matched to our barangays by 10-digit PSGC code. All 132 barangays matched and each town's barangays add up (see Figures), so barangay growth 2020 to 2024 can be shown.
2. **Diffun growth differs in the second decimal (0.90 against 0.91).** See the Figures table: scene's 0.91 matches the geometric rate; the page's rate (the same as the People tab, exponential) gives 0.90. This is the People tab's open question 7 (which formula), not a new one.

## How the sources were read

- **PSA PSGC publication datafile, 4th quarter 2023** (source `psa-psgc-4q-2023`), sheet "PSGC", column "2020 Population", rows under Quirino (province code 0205700000; codes starting 02057; level Prov, Mun or Bgy). Read with `npm run import:psgc -- <path>` (`scripts/psgc-parse.ts`, `scripts/import-psgc.ts`). The importer stops and writes nothing if any sum below fails. The file is untrusted data: it was only read as text and numbers.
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
| Barangays of Aglipay added up, 2020 | 30,714 | n/a | the Aglipay barangay rows of the PSGC datafile; the file's Aglipay row says 30,714, and OpenSTAT says 30,714 | match |
| Barangays of Cabarroguis added up, 2020 | 33,533 | n/a | the Cabarroguis barangay rows of the PSGC datafile; the file's Cabarroguis row says 33,533, and OpenSTAT says 33,533 | match |
| Barangays of Diffun added up, 2020 | 56,102 | n/a | the Diffun barangay rows of the PSGC datafile; the file's Diffun row says 56,102, and OpenSTAT says 56,102 | match |
| Barangays of Maddela added up, 2020 | 40,943 | n/a | the Maddela barangay rows of the PSGC datafile; the file's Maddela row says 40,943, and OpenSTAT says 40,943 | match |
| Barangays of Saguday added up, 2020 | 17,137 | n/a | the Saguday barangay rows of the PSGC datafile; the file's Saguday row says 17,137, and OpenSTAT says 17,137 | match |
| Barangays of Nagtipunan added up, 2020 | 25,399 | n/a | the Nagtipunan barangay rows of the PSGC datafile; the file's Nagtipunan row says 25,399, and OpenSTAT says 25,399 | match |
| Six towns added up, 2020 (PSGC file) | 203,828 | n/a | the file's six town rows add up to 203,828, and its Quirino row says 203,828, equal to the OpenSTAT province row | match |
| Dagupan (Aglipay) population 2020 | 1,201 | not in notes | PSGC file, PSGC 0205701001 | no scene figure |
| Andres Bonifacio (Diffun) population 2020 | 4,037 | not in notes | PSGC file, PSGC 0205703001 | no scene figure |
| Cabaruan (Maddela) population 2020 | 1,911 | not in notes | PSGC file, PSGC 0205704006 | no scene figure |
| Diffun growth a year 2020 to 2024 | 0.90 (exponential: ln(58,254 / 56,102) / 4.16 years, 1 May 2020 to 1 July 2024; 0.9033 before rounding) | 0.91 | worked out by us from the two counts with `annualGrowth` and `CENSUS_DATES`. The geometric rate gives 0.9086, which rounds to 0.91 | differs (formula, see To decide 2) |

Unmatched barangays: none. The file lists 132 barangays under Quirino and our data holds 132; every code matches both ways, so every barangay has a 2020 row. Names were not used for matching.

Other towns' growth 2020 to 2024 by the page's formula (not compared): Aglipay 0.68, Cabarroguis 0.83, Maddela 0.54, Saguday 1.00, Nagtipunan 1.06; province 0.81 (equals PSA's published 0.81).

Counts: 8 match, 1 differs, 0 not reachable, 9 with no scene figure to compare (6 towns, 3 sample barangays).

## Public places from OpenStreetMap (Task 2)

**Source used: scene.ph fallback, not the original.** The Overpass API refused us on 15 December 2026: its answer to our first request (a polite one, with a User-Agent naming the site) was "Your queries are permanently banned from overpass-api.de". We did not go around the ban (no other server, no other address). Under the owner's rule (13 December 2026) the counts below are scene.ph's, as given in the design notes (page https://scene.ph/atlas/quirino, read 13 December 2026, which counts OpenStreetMap features on 30 September 2026). They are stored under source `osm-2026-09-30`, which names scene.ph, and they are **from scene.ph, not checked against the original**. We did not fetch scene.ph.

- OpenStreetMap relation of Quirino province: **not read** (the Overpass request that looks it up was the one refused). `scripts/import-osm.ts` takes the relation id as its argument; record it here when the importer is run.
- Read date for our own counts: none yet. The date on the stored rows is the date scene.ph says it counted (30 September 2026).
- Station and park names: none (empty `data/osm-names.csv`), so the page shows "Data pending" for the lists.
- Hospitals and health centres: scene.ph gives one figure for both (15), and the site keeps them as two indicators. We cannot split it, so `osm_hospitals` and `osm_health_centres` have no value yet.

Tags the importer will use per kind (`OSM_KINDS` in `src/lib/osm.ts`; a feature matching two tags of one kind is counted once; nodes, ways and relations all count):

| Kind (indicator) | Tags |
|---|---|
| Government offices (`osm_government_offices`) | `amenity=townhall`, `office=government` |
| Hospitals (`osm_hospitals`) | `amenity=hospital` |
| Health centres and clinics (`osm_health_centres`) | `amenity=clinic`, `healthcare=centre` |
| Schools (`osm_schools`) | `amenity=school` |
| Places of worship (`osm_places_of_worship`) | `amenity=place_of_worship` |
| Markets (`osm_markets`) | `amenity=marketplace` |
| Stations and terminals (`osm_stations_terminals`) | `amenity=bus_station`, `public_transport=station` |
| Parks (`osm_parks`) | `leisure=park` |

| Figure | Our value | scene.ph (30 Sep 2026) | Source | Result |
|---|---|---|---|---|
| Government offices | 84 | 84 | scene.ph | not reachable (original); value is scene.ph's |
| Hospitals and health centres | none | 15 | scene.ph (one figure for both) | not reachable; not stored (cannot be split) |
| Schools | 186 | 186 | scene.ph | not reachable (original); value is scene.ph's |
| Places of worship | 22 | 22 | scene.ph | not reachable (original); value is scene.ph's |
| Markets | 5 | 5 | scene.ph | not reachable (original); value is scene.ph's |
| Stations and terminals | 5 | 5 | scene.ph | not reachable (original); value is scene.ph's |
| Parks | 1 | 1 | scene.ph | not reachable (original); value is scene.ph's |

To replace these with our own read: run `npm run import:osm -- <relation id>` from a network that Overpass accepts (or ask the Overpass operators), then compare with this table; a difference is recorded here, not held back.

## Page weight, map and phone width (Task 5)

- **Map weight:** the town map draws each town's outline once and recolours it from the chosen shading in CSS (a class per shading on each outline), not once per shading. Places page gzip measured by `npm run test:launch` on 17 December 2026: 14,878 bytes before the change, 14,611 after.
- **Budget:** Places has its own limit of 14,848 bytes (14.5 KB), the measured size rounded up to the next 0.5 KB; People keeps 15,360; no tab page may exceed 20 KB (owner, 13 December 2026).
- **Phone width (360 px):** `tests/launch/tabs.spec.ts` checks that the page does not scroll sideways at 360 px; with scripts off the People shading and its key show; Tab reaches the shading choices and the right arrow key switches to People per km² and shows its key.
