# Land tab: checks of the new numbers

Checked on 17 December 2026. Results: `match`, `differs`, `not reachable`.

**Every figure in the features table below comes from scene.ph (Quirino page, Land section, read once on 17 December 2026), not from the original, and is not checked by this site.** The page must say so. The original sources were tried first (see How the sources were read). Our notes are in our own wording.

## How the sources were read

- **scene.ph** `https://scene.ph/atlas/quirino`, one page, no crawling. Stored as source `scene-land-2026`. Its river and peak lists are OpenStreetMap features (ODbL, © OpenStreetMap contributors). Overpass (overpass-api.de) has banned this network, so the OpenStreetMap data was not read directly.
- **Republic Act 11038 (Official Gazette page)**: not reachable (HTTP 403 on 17 December 2026). 
- **PAGASA climate page** `https://www.pagasa.dost.gov.ph/information/climate-philippines`: reached, but it names no climate type for Quirino and does not describe Type III. It only gives the rainy (June to November) and dry (December to May) seasons nationally. Not enough to confirm the type.
- **DENR River Basin Control Office** `rbco.denr.gov.ph`: not reachable (host not found).
- **DENR-BMB Casecnan page** `https://bmb.gov.ph/casecnan-protected-landscape/`: not reachable (HTTP 403, 17 December 2026).
- **NWRB** `https://nwrb.gov.ph/`: not reachable (HTTP 403, 17 December 2026). Nothing about the Cagayan River Basin was read.
- Sources: `scene-land-2026` covers rivers, peaks and river_count (OpenStreetMap data, ODbL). `scene-land-2026-other` covers the protected landscape, basin and climate type (scene.ph's reading of government sources; no ODbL claim).

## To decide

1. scene.ph says 15 rivers but lists 8. The page can only list 8; the count 15 is stored as `river_count` (2026).
2. Mount Dialanese is 1,808 m on the map, higher than the model's highest point (1,767 m). Different measures (mapped summit against a 30 m elevation model); the page needs one plain line saying so.

## Figures

| Item | Our value | scene.ph | Source and where | Result |
|---|---|---|---|---|
| Land area | 3,139.48 km² | 3,139.48 km² | PSA OpenSTAT (LMB 2019 masterlist), stored; scene.ph Land section | match |
| Lowest height | 78 m | 78 m | Copernicus DEM, stored; scene.ph | match |
| Average height | 561 m | 561 m | same | match |
| Highest height | 1,767 m | 1,767 m | same | match |
| Number of rivers | 15 | 15 | scene.ph | not reachable (original); value is scene.ph's |
| Cagayan River | 102.3 km inside, 521.5 km whole | same | scene.ph | not reachable (original); scene.ph's |
| Dumatata River | 47.6 km inside | same, no whole length | scene.ph | not reachable (original); scene.ph's |
| Addalam River | 39.9 of 84.6 km | same | scene.ph | not reachable (original); scene.ph's |
| Manglad River | 31.0 of 42.7 km | same | scene.ph | not reachable (original); scene.ph's |
| Ngilinan River | 29.7 of 38.8 km | same | scene.ph | not reachable (original); scene.ph's |
| Dibuluan River | 27.6 of 65.4 km | same | scene.ph | not reachable (original); scene.ph's |
| Lagoy River | 24.3 of 39.5 km | same | scene.ph | not reachable (original); scene.ph's |
| Tungcab River | 21.5 km inside | same, no whole length | scene.ph | not reachable (original); scene.ph's |
| Mount Dialanese | 1,808 m | 1,808 m | scene.ph (OpenStreetMap) | not reachable (original); scene.ph's |
| Mount Otundo | 1,455 m | 1,455 m | scene.ph (OpenStreetMap) | not reachable (original); scene.ph's |
| Mount Blanco, Mount Difun, Mount Dumapata, Mount Katgipsipan | no height | height not mapped | scene.ph (OpenStreetMap) | not reachable (original); scene.ph's |
| Casecnan Protected Landscape, inside Quirino | 203.45 km² (20,345 ha) | 20,345 ha, about 7 of every 100 hectares | scene.ph (`scene-land-2026-other`) | not reachable (BMB 403); scene.ph's |
| Casecnan Protected Landscape, whole | 862.47 km² (86,247 ha), in the note | 86,247 ha, Republic Act 11038 (re-read 17 Dec: confirmed) | scene.ph | not reachable (BMB 403); scene.ph's |
| River basin | Cagayan River Basin; note says 132 barangays is unclear | 132 barangays "lie inside it" (also Quirino's whole barangay count) | scene.ph | not reachable (RBCO not found, NWRB 403); scene.ph's |
| Climate type | Type III | Type III, covers "95 of every 100 parts" of the land (confirmed on re-read; not stored), from the PAGASA climate map, approximate | scene.ph | not reachable (PAGASA page does not name it); scene.ph's |

Counts: 4 match (stored figures compared with scene.ph), 0 differ, all other items not reachable at the original.
