# Quirino at a Glance — Places tab (province tabs, increment 2)

Addendum to `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md`. Everything there still holds: the owner's decisions of 13 December 2026, the constraints, the verification rule and the anti-goals. Increment 1 (the tab bar and the People tab) is live.

## Intent

Students should be able to answer two questions without leaving the tab: which town or barangay is the biggest, the most crowded or the fastest growing; and how many schools, clinics, markets and other public places Quirino has. This covers scene.ph's "Places" section (Appendix A of the main spec), in our own look and words, with every number checked against its original source.

## What the owner decided (14 December 2026)

He approved the proposed design as a whole ("you idea is ok"). That covers:

1. **The map:** a simple coloured map of the six towns, drawn into the page, shaded by people, density or growth. It does not zoom; it links to the Atlas for that. No zoomable map on this tab.
2. **Densest barangays:** shown as "Data pending" until a published barangay land area exists. Map-measured estimates of barangay area are not used.
3. **Contents and order**, as below.
4. **Forwarding:** the old Public places address forwards to the new tab.

## Approaches considered

1. **Simple coloured map built into the page (chosen).** Light and fits the tab budget, with no map library. Cost: no zooming or clicking; the Atlas link covers that.
2. **Zoomable map like the Atlas.** Rejected: about five times heavier, so it would need a much bigger size limit, and the Atlas already does it.
3. **No map, tables only.** Rejected: scene's map is one of the facts students see first, and a coloured map shows town size and density at a glance.

## The Places tab (`/data-bank/places/`), in this order

1. **Banner** "Places", with a lede: six towns and 132 barangays, the largest town and its share (computed).
2. **Map of the six towns**, shaded by people (2024), density (2024) or yearly growth (2020–2024). The reader picks the shading with three choices; each shading has a legend with its value ranges, and each town is labelled with its name so colour is never the only cue. The map is hidden from screen readers because the table below carries the same numbers. Link: "Zoom in on the Atlas" → `/atlas/`.
3. **The six towns** table: Town (linked to its town page), People 2024, Share of the province, Growth a year 2020–2024, Land area (km²), People per km². Sorted by people, largest first.
4. **Rankings**, as orange-and-green bars (the BarList from increment 1):
   - the 10 barangays with the most people (2024), each with its town;
   - the 10 fastest-growing barangays, 2020–2024;
   - the towns from most to fewest people, and from fastest to slowest growing;
   - densest barangays: heading and "Data pending" (see decision 2).
5. **Public places** counts as cards: government offices, hospitals, health centres and clinics, schools, places of worship, markets, stations and terminals, parks. Plus the names of the stations and terminals and of the parks, as lists. The date the map data was read is shown; OpenStreetMap is a map anyone can edit, so the counts show what is mapped, not an official register (say this in plain words, without the word "official").
6. **Sources for this page:** the numbered list, as on the People tab.

The Public places page (`/data-bank/infrastructure`) forwards to `/data-bank/places/`. The Places tab in the tab bar points to the new address. The Data Bank index card for that category points to the new tab. Nothing that page shows today disappears: every indicator of the `infrastructure` category appears on the Places tab with a value or "Data pending".

## New data, each checked against its original source

- **Town and barangay population, 2020:** PSA 2020 Census of Population (OpenSTAT, as used for 2024). Needed for growth 2020–2024. Check: the six towns add up to the province; the barangays of each town add up to the town.
- **Public place counts and the names of stations and parks:** OpenStreetMap, read through the Overpass API on one stated date, within the province boundary, using one written list of map tags per kind (recorded in the source row and the check file). Licence: ODbL, "© OpenStreetMap contributors". scene.ph's counts (30 Sep 2026) are compared; differences are expected because the map changes, so for this source a difference is recorded, not held back, as long as our query and date are stated.
- **Barangay land area:** not added (decision 2).
- Growth uses the same formula as the People tab (the owner's open decision on the formula applies here too).

Every number is listed in `docs/checks/places-tab.md` with our value, scene's value, the source and where in it, and match/differs/not reachable, as for People. If the owner's earlier instruction applies ("if you cant find the data use the data from scene.ph"), a figure taken from scene is cited to scene and marked so in the check file.

## Constraints specific to this tab

- **Page size:** tab pages are approved up to 20 KB gzip. The Places tab gets its own measured limit (just above its measured size, rounded up to the next 0.5 KB, never above 20 KB); the People tab keeps its 15 KB. If Places would exceed 20 KB, stop and ask the owner.
- **No map library and no `data-chart` marker** on the tab. The map is an inline SVG built at build time from the existing town outlines (`public/geo/quirino-municipalities.geojson`, geoBoundaries, already credited).
- **Choosing the shading** works without JavaScript if possible (for example three radio buttons styled as tabs, with CSS showing one shading at a time); if a few lines of JavaScript are needed, the map must still show the people shading when scripts are off.
- Every colour from the existing tokens; the shading uses one colour scale at a time with at least 3:1 between neighbouring steps and a labelled legend.
- Phone width 360 px: no sideways scrolling of the page; the map scales down.

## Non-goals

Barangay maps on this tab (the Atlas has them); barangay density; a list of every school or health centre by name; any zooming or clicking on the map; changing the Atlas or the town pages.

## Anti-goals

- A count from OpenStreetMap presented as a complete register.
- Map-measured barangay areas presented as published figures.
- A map whose colours are the only way to read it.
- A town or barangay growth rate worked out across different census areas without saying so.

## Left to the builder

Component names; the shading steps and ranges (equal-count groups or rounded breaks, said in the legend); the exact OpenStreetMap tags per kind (written down in the check file); whether rankings show 10 or fewer on a phone; how the towns' labels are placed on the map.
