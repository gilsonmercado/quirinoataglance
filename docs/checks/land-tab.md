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

## Figures (raw-text check)

On 17 December 2026 the scene.ph page was downloaded once with curl (HTTP 200, 831,045 bytes) and every figure below was searched in its raw text (tags stripped). "scene.ph text" quotes the number only. Land area and the three heights are stored from original sources and compared here.

| Item | Our value | scene.ph text matched | Source id | Result |
|---|---|---|---|---|
| Land area | 3,139.48 km² | "3,139.48 km²" | psa-openstat-land-area (stored) | match |
| Lowest, average, highest height | 78, 561, 1,767 m | "78 m", "561 m", "1,767 m" | copernicus-dem-30m (stored) | match |
| Number of rivers | 15 | "15 in all" | scene-land-2026 | match |
| Cagayan River | 102.3 km inside, 521.5 whole | "102.3 of 521.5 km" | scene-land-2026 | match |
| Dumatata River | 47.6 inside, no whole | "47.6 km" | scene-land-2026 | match |
| Addalam River | 39.9 of 84.6 | "39.9 of 84.6 km" | scene-land-2026 | match |
| Manglad River | 31.0 of 42.7 | "31.0 of 42.7 km" | scene-land-2026 | match |
| Ngilinan River | 29.7 of 38.8 | "29.7 of 38.8 km" | scene-land-2026 | match |
| Dibuluan River | 27.6 of 65.4 | "27.6 of 65.4 km" | scene-land-2026 | match |
| Lagoy River | 24.3 of 39.5 | "24.3 of 39.5 km" | scene-land-2026 | match |
| Tungcab River | 21.5 inside, no whole | "21.5 km" | scene-land-2026 | match |
| Mount Dialanese | 1,808 m | "1,808 m" | scene-land-2026 | match |
| Mount Otundo | 1,455 m | "1,455 m" | scene-land-2026 | match |
| Blanco, Difun, Dumapata, Katgipsipan | no height | "height not mapped" (each) | scene-land-2026 | match |
| Casecnan, whole | 86,247 ha (note) | "86,247 ha" with Republic Act No. 11038 | scene-land-2026-other | match |
| Casecnan, inside Quirino | 203.45 km² (20,345 ha) | "20,345 ha", "7 of every 100 hectares" | scene-land-2026-other | match |
| Cagayan River Basin | named; note on 132 | "132 of its barangays lie inside it" | scene-land-2026-other | match (wording unclear, flagged in note) |
| Climate type | Type III | "Type III", "95 of every 100 parts" (95 not stored) | scene-land-2026-other | match |

All of these are scene.ph's, not checked against the original (see How the sources were read).

## Validation

- Each river's inside length is at most its whole length: passes for all 6 rivers with both (checked by `checkLandFeatures` in `npm run check:data`).
- Peak heights against the highest town height stored (Maddela 1,767 m, the province's highest): Mount Dialanese 1,808 m is 41 m above it, under the 100 m flag; Otundo 1,455 m is below. No peak flagged. They differ because a mapped summit and a 30 m elevation model are different measures.
- Peaks in Quirino: scene.ph lists them under Quirino's "Peaks" but gives no town for any, so no town is kept in a note.
- Notes: every note is our own wording. A comparison with the raw scene.ph text found no run of 5 or more consecutive words in common (after one note was reworded).
- Credits: rivers, peaks and river_count point to scene-land-2026 (ODbL, OpenStreetMap contributors via scene.ph); Casecnan, basin and climate point to scene-land-2026-other (scene.ph's reading of named government sources; no ODbL claim).
