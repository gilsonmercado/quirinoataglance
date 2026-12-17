# Land tab: checks of the new numbers

Checked on 17 December 2026. Results: `match`, `differs`, `not reachable`.

**Unless the cross-check section below says otherwise, a figure in the features table comes from scene.ph (Quirino page, Land section, read once on 17 December 2026), not from the original, and is not checked by this site.** The page says so. The original sources were tried first (see How the sources were read). Our notes are in our own wording.

## How the sources were read

- **scene.ph** `https://scene.ph/atlas/quirino`, one page, no crawling. Stored as source `scene-land-2026`. Its river and peak lists are OpenStreetMap features (ODbL, © OpenStreetMap contributors). Overpass (overpass-api.de) has banned this network, so the OpenStreetMap data was not read directly.
- **Republic Act 11038 (Official Gazette page)**: not reachable (HTTP 403 on 17 December 2026). 
- **PAGASA climate page** `https://www.pagasa.dost.gov.ph/information/climate-philippines`: reached, but it names no climate type for Quirino and does not describe Type III. It only gives the rainy (June to November) and dry (December to May) seasons nationally. Not enough to confirm the type.
- **DENR River Basin Control Office** `rbco.denr.gov.ph`: not reachable (host not found).
- **DENR-BMB Casecnan page** `https://bmb.gov.ph/casecnan-protected-landscape/`: not reachable (HTTP 403, 17 December 2026).
- **NWRB** `https://nwrb.gov.ph/`: not reachable (HTTP 403, 17 December 2026). Nothing about the Cagayan River Basin was read.
- Sources: `scene-land-2026` covers rivers, peaks and river_count (OpenStreetMap data, ODbL). `scene-land-2026-other` covers Casecnan's part inside Quirino and the river basin (scene.ph's reading of government sources; no ODbL claim). Casecnan's whole area comes from `ra-11038-lawphil` and `protected-planet-casecnan`, and the climate type from `bswm-quirino-arabica`.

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
| Casecnan, whole | 86,247 ha (note) | "86,247 ha" with Republic Act No. 11038 | ra-11038-lawphil;protected-planet-casecnan | match |
| Casecnan, inside Quirino | 203.45 km² (20,345 ha) | "20,345 ha", "7 of every 100 hectares" | scene-land-2026-other | match |
| Cagayan River Basin | named; note on 132 | "132 of its barangays lie inside it" | scene-land-2026-other | match (wording unclear, flagged in note) |
| Climate type | Type III | "Type III", "95 of every 100 parts" (95 not stored) | bswm-quirino-arabica | match |

This is the first read, all from scene.ph. The Cross-check section below supersedes it for Casecnan's whole area, the climate type, Mount Dialanese, Difun, Dumapata, the basin and the Cagayan River's whole length.

## Validation

- Each river's inside length is at most its whole length: passes for all 6 rivers with both (checked by `checkLandFeatures` in `npm run check:data`).
- Peak heights against the highest town height stored (Maddela 1,767 m, the province's highest): Mount Dialanese 1,808 m is 41 m above it, under the 100 m flag; Otundo 1,455 m is below. No peak flagged. They differ because a mapped summit and a 30 m elevation model are different measures.
- Peaks in Quirino: scene.ph lists them under Quirino's "Peaks" but gives no town for any, so no town is kept in a note.
- Notes: every note is our own wording. A comparison with the raw scene.ph text found no run of 5 or more consecutive words in common (after one note was reworded).
- Credits: rivers, peaks and river_count point to scene-land-2026 (ODbL, OpenStreetMap contributors via scene.ph); the Casecnan inside-Quirino part and the basin keep scene-land-2026-other (scene.ph's reading of named government sources; no ODbL claim); Casecnan's whole area now points to RA 11038 (Lawphil) and Protected Planet, the climate type to DA-BSWM, the basin also to Wikipedia, and Dialanese to Wikipedia and PeakVisor (see the Cross-check section).

## Cross-check against other sources (17 December 2026, owner-approved)

One page per source, downloaded once with curl and searched in its raw text (tags stripped). Wikipedia, PeakVisor and Protected Planet were all reachable. Status: match, differs, single source (only one source, not checked by this site).

| Figure | Sources on the page | Quoted number | Status |
|---|---|---|---|
| Casecnan Protected Landscape, whole area | Republic Act No. 11038 (Lawphil); Protected Planet | law: "86,246.77" hectares, listed as "Quirino, Nueva Vizacaya, and Aurora"; Protected Planet: "Reported area (km²)" 862.47 | match (86,246.77 ha is 862.47 km²; scene.ph's 86,247 ha agrees). The page states it as fact from the law. |
| Casecnan, part inside Quirino | scene.ph (other) | 20,345 ha (203.45 km²) | single source |
| Cagayan River Basin, province inside it | scene.ph (other); Wikipedia, Quirino | Wikipedia: "situated within the upper portion of the Cagayan River basin" | match for the province being in the basin. scene.ph's "132 barangays" is single source (it equals the province's whole barangay count). |
| Climate Type III | DA Bureau of Soils and Water Management (Arabica suitability map, Quirino) | "The whole part of Quirino classified as climatic Type III." Type III: "No very pronounced maximum rain period, with a dry season lasting only from one to three months, either during the period from December to February or from March to May" | match with scene.ph's Type III. Not marked unchecked. Our sentence is reworded. |
| Nearest weather station | scene.ph (other) | "At Casiguran, the nearest PAGASA station, 51 km away" (scene.ph averages 1991 to 2020) | single source; the page says "scene.ph names". |
| Mount Dialanese, 1,808 m | scene.ph; Wikipedia, Quirino; PeakVisor | Wikipedia: "Highest elevation (Mount Dialanese) 1,808 m"; PeakVisor: "The highest is Mount Dialanese (1,808 m)" | match across three sources |
| Mount Difun, 836 m | PeakVisor | "Mount Difun 836 m" | single source (scene.ph has no height); not checked by this site |
| Mount Dumapata, 659 m | PeakVisor | "Mount Dumapata 659 m" | single source (scene.ph has no height); not checked by this site |
| Mount Blanco | scene.ph | no height | PeakVisor lists "Mount Blanco 263 m" and calls it a hill. That is probably a different feature from the one scene.ph names, so the page keeps "height not mapped". Not adopted. |
| Mount Katgipsipan | scene.ph | no height | PeakVisor lists no such peak. Stays "height not mapped". |
| Cagayan River, whole length | scene.ph 521.5 km; Wikipedia, Cagayan River | Wikipedia: "approximately 505 kilometres" | differs (521.5 against about 505). Both shown, each with its own source mark; the page says it depends on how the river is measured. |
| Cagayan River, 102.3 km inside Quirino; the other rivers' lengths; river count 15; Otundo 1,455 m | scene.ph | - | single source, OpenStreetMap via scene.ph (ODbL) |

The page's own sentences and the notes in land-features.csv for these rows were compared with each new source's text: no run of 5 or more words in common except proper names ("Cagayan River Basin", "Bureau of Soils and Water Management").

## Final status (17 December 2026)

- Budget: the Land page measured 13,375 bytes gzip (HTML, CSS and JS, as `tests/launch/budget.test.ts` counts); its limit in `TAB_BUDGETS` is 13,824 bytes (13.5 KB). No other budget changed. The Sources page measured 10,059 of 10,240 bytes; left alone.
- Phone width: `/data-bank/land/` is in the 360 px no-sideways-scroll and tab-bar checks in `tests/launch/tabs.spec.ts`.
- Figures, as data/land-features.csv now stands:
  - Casecnan whole area: RA 11038 (Lawphil) and Protected Planet, primary.
  - Climate type: DA-BSWM, primary.
  - Mount Dialanese: scene.ph, Wikipedia and PeakVisor.
  - Mount Difun and Mount Dumapata: PeakVisor only, not checked.
  - River basin: scene.ph and Wikipedia.
  - Cagayan River whole length: 521.5 km from scene.ph, about 505 km from Wikipedia; both shown.
  - Still scene.ph only, not checked: the inside-Quirino river lengths, the other rivers, the river count, Mount Otundo, Casecnan inside Quirino (203.45 km²) and the nearest-station sentence.
- Data: `npm run check:data` says "Data OK".
