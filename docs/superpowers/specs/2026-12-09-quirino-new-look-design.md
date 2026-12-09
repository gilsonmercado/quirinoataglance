# Quirino at a Glance — New Look (Stage 1) Design

Date: 2026-12-09. Builds on [2026-12-09-quirino-site-design.md](2026-12-09-quirino-site-design.md), whose goals, anti-goals and rules still apply unless this document changes them.

## Intent and why

The owner wants Quirino at a Glance to be the one open, free place with everything about Quirino province, for the planning office, residents and students. It should look like the PPDO-Isabela website (https://ppdoisabela.com/) but be about Quirino, in an orange theme, with real photos. "Open" means **open to read**: anything on the site is free to view with no login. Tables and charts stay view-only (not downloadable), as decided before.

The whole vision is built in four stages, each finished and live before the next:

1. **New look** — this document.
2. **Barangays** — all 132 barangays, a page each, population, barangay-level map.
3. **More data, section by section** — economy, government, land and hazards, education, health, history; each from its own official source with its own import.
4. **Photos and featured stories.**

Stages 2–4 get their own designs later.

## Goals (stage 1)

1. The site's layout reads like PPDO-Isabela: full-width photo hero with title, one-line subtitle and one call-to-action button; a band of four bold colour tiles under the hero; dropdown menus in the header with a highlighted "Data Bank" button.
2. Orange is the brand colour, taken from the Quirino logo (`#FB8005`).
3. The homepage leads with the hero, the four tiles, then the existing key-figure cards.
4. Every existing page (Data Bank, categories, Atlas, Towns, town pages, Plans & Reports, Glossary, Sources, About, Contact, Search) adopts the new header, footer, colours and type, without losing any content or behaviour.
5. One free-licensed hero photo from Wikimedia Commons, credited on the page (author, licence, link).

## Non-goals (stage 1)

- Barangay pages and maps, new data sections, story content, more photos (stages 2–4).
- A dark theme.
- Downloads of tables or charts.
- Copying anything from scene.ph or PPDO-Isabela (their layout is a reference for the look only; no code, text, images or assets are taken).

## Anti-goals (failure even if it "works")

- Looking official: no provincial seal, crest, or government office identity; no word "official"; the "independent project" disclaimer stays in the footer.
- Losing honesty: any figure without its source, year and licence.
- Pages that need JavaScript to show text, tables, or the menu; pages that become heavy on phones with weak signal.
- Text or buttons failing WCAG 2.1 AA contrast (bright orange cannot carry white text).
- Unlicensed or uncredited images.

## Constraints

- Keep the current stack: Astro static site, data in `data/*.csv`, tokens-only styling (colour literals only in `src/styles/tokens.css`), the existing test suites (`npm test`, `npm run test:launch`: axe at 320 and 1280 px, links, page-weight budgets) and the contrast test.
- Page-weight budgets stay (8 KB ordinary, 90 KB chart pages) for HTML/CSS/JS; the hero photo is counted separately: serve it responsively (several widths, modern format, `srcset`/`sizes`, explicit dimensions, compressed, ≤ 200 KB at the largest desktop size, ≤ 80 KB at phone size) and give the launch budget test a separate image budget.
- The hero must stay readable over the photo (dark overlay so text contrast passes) and must still look intentional if the image fails to load (solid colour background).
- No overflow at 320 px; the menu keeps working without JavaScript (links visible as a wrapped list), keeps `aria-current`, the popover behaviour and the text-scale rules.
- The Contact page stays without an email until the owner gives one.

## Approaches considered

- **A. Restyle the current site (chosen).** Keep Astro, data and tests; add PPDO-style parts (photo hero, colour tiles, dropdown menus, Data Bank button) and move the palette to orange. Keeps every proven check and fast pages; matching PPDO takes design work.
- **B. Rebuild with PPDO's framework (Angular Material).** Closest copy of PPDO's look, but throws away working code and tests, and pages would need JavaScript to show anything — slower on weak mobile signal and against the site's no-JS rule.
- **C. Swap colours only.** Fast, but does not look like PPDO (no hero, tiles or dropdowns).

The owner picked **A**.

## What the owner decided

- Look like PPDO-Isabela, about Quirino, orange theme, real photos from online.
- Cover everything about Quirino over time; "open" = open to read; tables stay view-only.
- The four-stage order above.
- Approach A.
- The homepage sketch and menu below (answered "ok").

## The design

### Homepage

```
Header: [logomark] Quirino at a Glance   Home  About▾  Data▾  Atlas▾  Towns▾
                                         Plans & Reports  Contact  [Data Bank]
Hero:   full-width photo, dark overlay
        Quirino at a Glance
        Open data, maps and facts on Quirino province, in plain words.
        [ Explore the Data Bank ]
        Photo credit line (author, licence, link)
Tiles:  People (green)        — 210,841 in 2024 →  links to Data Bank social
        Land & Maps (cyan)    — 3,139 km² →        links to Atlas
        Economy (orange)      — →                  links to Data Bank economic
        Towns & Barangays (gold) — 6 · 132 →       links to Towns
Key figures: the existing cards, restyled in orange.
Search box (as now).
Footer: disclaimer · figures last checked · photo credits · licences.
```

The tile figures come from the same data and rules as the key figures (latest value, with year); a tile with no figure shows its title and arrow only. Tiles are links, keyboard-focusable, with visible focus.

The "Featured stories" section of PPDO is **left out** until stage 4 (no empty boxes).

### Menu

- **Home**
- **About ▾**: About the project · Sources (how data is sourced, licences) · Glossary
- **Data ▾**: Data Bank overview · one link per category (social, economic, environmental, institutional, infrastructure, other — the existing categories)
- **Atlas ▾**: Municipal map (now); barangay map added in stage 2
- **Towns ▾**: Towns overview · the six towns
- **Plans & Reports**, **Contact**
- **[Data Bank]**: highlighted orange button, like PPDO's.

Dropdowns must work by keyboard and touch, close with Escape and on outside click, and without JavaScript each group shows its links as a plain list. On narrow screens the whole menu collapses into the existing popover. Search stays reachable (header link or the homepage box, as now).

### Colours

- Palette from the logo, built with the same tool settings as before (OKLCH, Tailwind stops 50–950): orange (brand) `#FB8005`, green `#285719`, cyan `#34BFD9`, neutral slate `#475569`, plus a new **gold** ramp for the fourth tile from source `#E8A317` (my call: the logo's warm yellow-orange family; adjust if it clashes).
- Semantic tokens: brand = orange; buttons and links use a deep orange that passes 4.5:1 with white text (pick the lightest step of the orange ramp that passes; if the ramp's passing steps turn too red, the builder may add one hand-tuned deep-orange token and prove its contrast in the test); text stays dark slate on white; focus ring passes 3:1.
- Tile text colour is chosen per tile so it passes AA (dark text on light tiles, white on dark tiles).
- Charts and the Atlas map keep reading their colours from tokens; the map ramp may stay water/cyan (it encodes data, not brand).

### Hero photo

- From Wikimedia Commons, free licence (CC BY, CC BY-SA, or public domain), of Quirino: first choice the Quirino Provincial Capitol (Cabarroguis), second a river or landscape shot. Chosen for good composition with space for centred text.
- Stored in the repo (not hot-linked), resized and compressed at build or once by a script; attribution recorded in one data file (e.g. `data/images.csv`: file, title, author, licence, licence URL, source URL) and shown under the hero and on the Sources page. Validation rejects an image without author, licence and source URL.
- The photo is decoration plus credit: empty alt text if it carries no information, or a short alt if it does.

### Every other page

Same header, footer, type scale and tokens. Page titles get a slim orange-accented banner (no photo) so inner pages feel related to the homepage. Cards, tables, notices and source notes take the orange theme. No content is removed.

## Answers to the builder check

- **Logomark:** keep the site's own invented mark (`src/components/LogoMark.astro`, hills/river/sun) — never the provincial seal or logo. Recolour it so it sits well in the orange header (e.g. orange tile or orange sun), and update `public/favicon.svg` to match. The provincial logo was used only as the source of the colours.
- **"132" barangays:** already in the data (`barangay_count`, 2024, source `psa-openstat-counts-2024`), as is `municipality_count` (6). The Towns tile uses those rows with their source rules; no new data in stage 1.
- **Atlas:** a plain link (no dropdown) until stage 2 adds the barangay map; then it becomes a dropdown. No one-item dropdowns anywhere.
- **Data Bank button** intentionally duplicates "Data ▾ → Data Bank overview".
- **Search:** a header link to `/search` on every page, plus the homepage search box.
- **No suitable photo:** if no Commons photo of Quirino meets the licence and composition rules, ship stage 1 with the solid-colour hero and the image pipeline and `images.csv` validation built and tested (with a test fixture image); say so in the report. Commons holds ~200 photos each for Cabarroguis and Diffun, so this is unlikely.
- **Economy tile colour:** the four tiles must look distinct from each other and from the brand button: Economy uses a deeper, redder step of the orange ramp (or the gold ramp's darker step) than the brand orange of the Data Bank button; prove each tile's text contrast in the contrast test.

## What is left to the builder

- Exact type scale, spacing, shadows, radii and the hero overlay strength (within the contrast rules).
- Exact dropdown implementation (native elements preferred; must meet the menu rules above).
- Which Commons photo, within the rules above, and the image pipeline (Astro's image tooling or a one-off script).
- Whether the tiles show a figure, an icon, or both, as long as figures follow the source rules.
- Test updates where markup legitimately changes (never weakening a test).

## Calls I made (for the owner to check)

- Gold `#E8A317` as the fourth tile colour.
- The menu groupings above.
- Hero photo: the Capitol first, landscape second.
- Inner pages get a slim orange banner, not a photo.
- Featured stories left out until stage 4.
- Image budget: ≤ 200 KB desktop, ≤ 80 KB phone.
