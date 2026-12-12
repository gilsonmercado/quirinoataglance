# Quirino at a Glance — Land, weather and hazards (Stage 3, part 4)

## Intent and why

The owner wants an open website with all the data about Quirino. The Data Bank's "Land and climate" page is empty except for land area, and the pending list names elevation (lowest, average, highest), annual rainfall, rainy days, mean temperature and number of main rivers. The owner approved this scope on 12 December 2026: satellite-model climate figures (labelled as estimates), elevation by town from open satellite elevation data, and a hazards box that links to the government's own hazard maps without showing any figures of our own.

## Research findings that shape the design (12 December 2026)

- PAGASA (national weather service) publishes climate normals as station PDFs; none was found for Quirino, and raw data needs a signed request form. Not usable.
- NASA POWER (`https://power.larc.nasa.gov/api/temporal/climatology/point`, no key) gives modelled monthly rainfall (`PRECTOTCORR`, mm per day) and temperature (`T2M`, °C) climatology for 2001–2025 at any point (MERRA-2, a grid about 50 km wide). It is an estimate, not a weather station reading, and one point cannot show the lowlands (Diffun) and the Sierra Madre (Nagtipunan) apart.
- Copernicus DEM GLO-30 elevation tiles are open on AWS (`https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_<N..>_00_<E...>_00_DEM/…tif`, no key, 13 to 48 MB each). The province spans lon 121.28–122.06, lat 15.93–16.64, so four tiles (N15/N16 by E121/E122). The site's municipal boundaries are in `public/geo/quirino-municipalities.geojson` (six features: aglipay, cabarroguis, diffun, maddela, nagtipunan, saguday).
- The only free hazard ratings found (ThinkHazard, global) rate "coastal flood: High" for Quirino, which has no coast, so they are not shown. MGB's geohazard maps are images only and Project NOAH is still in beta: link out, no figures.
- No source found for "rainy days per year" or "number of main rivers": they stay "Data pending".

## Goals

1. The Land and climate page shows: key figures (annual rainfall, mean temperature, average elevation of the province), a monthly rainfall chart and table with monthly mean temperature, an elevation table by town (lowest, average, highest), a "Know your hazards" box with links to the government's hazard maps, and "Data pending" for rainy days and rivers.
2. Each town page shows that town's lowest, average and highest elevation.
3. Every figure comes from an import (never typed), with source, period and licence, and says plainly that climate figures are satellite-model estimates and elevation is from a satellite elevation model.

## Non-goals

Hazard ratings or maps of our own, rainfall by town, climate type, extremes, forecasts, live weather, barangay elevation, rivers, rainy days.

## Anti-goals

- Presenting a modelled climate estimate as if it were a weather station reading.
- Wrong units: NASA gives mm per **day**; the page shows mm per **month** and per **year**.
- Mixing up places: elevation of one town reported for another; a town polygon with no elevation data silently giving zeros.
- Showing a flood or landslide rating the site cannot stand behind.

## Rules settled before planning (designer's calls)

1. **Climate point.** The middle of the province's land: the mean of the six municipal polygons' bounding boxes' centre is acceptable; the builder picks and states the coordinates. Source id `nasa-power-climate`, licence per NASA's POWER data policy as published on its site (builder reads and quotes it; if no open licence statement is found, say "No licence stated by NASA; attributed to NASA POWER").
2. **Climate figures stored as observations** on place `quirino`, year = the last year of the period (2025), with the period (2001–2025) in the source name: 12 monthly rainfall values (mm, per-day value × days in month, 28 for February), 12 monthly mean temperatures (°C), and the existing `rainfall_annual_mm` (sum of the twelve months, rounded) and `temperature_mean_c` (NASA's annual mean). Indicator ids for the months are the builder's choice; they are shown by the Land and climate page, not listed twice.
3. **Elevation** is computed by an import script from the four DEM tiles and the six municipal polygons: lowest, average and highest pixel inside each polygon (rounded to whole metres), and the same three for the province over all six. Stored on the town and province places with the existing indicators `elevation_lowest_m`, `elevation_average_m`, `elevation_highest_m`, year = the year of the import. The source name says the elevation model, its 30 m resolution and that the site's simplified municipal boundaries were used, so values at the edges can differ a little from official ones. The statistics function is pure and unit-tested on a tiny synthetic grid and polygon.
4. **Checks that stop the import:** NASA returns twelve months for both parameters and no fill value (-999); the twelve monthly rainfall values sum to within 1% of NASA's annual figure times 365; the elevation of every town has at least 1,000 pixels; every town's average lies between its lowest and highest; the province highest equals the highest town.
5. **Hazards box**: static text with links to Project NOAH (`https://noah.up.edu.ph/know-your-hazards`) and MGB's geohazard maps (the builder finds MGB's current page, checks the link opens, and reports if bot protection prevents checking). Wording: it says the site does not show hazard figures and that residents should use these government maps and ask the local disaster office. No rating words (no "high", "low").
6. **Page route.** The Land and climate page (`/data-bank/environmental/`) has only about 179 B of its 8192 B budget spare, so it gets its own route like Economy and People. With the monthly chart it falls in the chart tier (90 KB). The other category pages must not get heavier. Town pages (chart tier, about 84.5 KB of 92 KB) take a small elevation block.
7. **Dependency.** The elevation script needs to read GeoTIFF tiles: one development-only package (`geotiff`) may be added; nothing from it reaches visitors. Any other new dependency is not allowed.

8. **Climate period** (builder-check answer, designer's call): use whatever period NASA's response reports and label it that way; the stored year is its last year. If it cannot be read from the response, the import fails.
9. **Route** (builder-check answer, designer's call): follow exactly what Economy and People did for their own routes (path, link from the Data Bank category list, what the old category page shows).

## Constraints

Static site; colours from tokens only; WCAG 2.1 AA; 320 px, no sideways page scroll and no table column hidden at 320 px; works without JavaScript (tables carry every figure); page-weight budgets are not raised; view-only; the letters "official" never appear in page text (so "officially", "unofficial" too); every figure shows source, period and licence.

## Left to the builder

Indicator ids and labels for monthly figures; chart type and how a month-labelled chart is built from the shared chart component (an opt-in prop is allowed); wording of source names in plain language; glossary entries (elevation, rainfall, mean temperature already exist; add "satellite model estimate" if useful).
