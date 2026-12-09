# Quirino at a Glance — New Look (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the existing Astro site to read like PPDO-Isabela (photo hero, four colour tiles, dropdown menus, Data Bank button) in an orange theme taken from the Quirino logo, without losing any content, rule or check.

**Architecture:** Change the shared layer first (tokens → header/footer/Base → shared components), then the homepage, then inner-page banners. One new data file (`data/images.csv`) carries photo credits and is validated like the other CSVs. The hero photo is stored in the repo and served responsively.

**Tech Stack:** Astro 7 static site, TypeScript, Vitest 5 (+ jsdom), Playwright + axe (launch checks), Chart.js, Leaflet, Pagefind, `astro:assets` (or a one-off sharp script) for the image.

**Spec:** `docs/superpowers/specs/2026-12-09-quirino-new-look-design.md` (builds on `docs/superpowers/specs/2026-12-09-quirino-site-design.md`).

## Global Constraints

- Colour literals only in `src/styles/tokens.css` (and `public/favicon.svg`, which cannot read CSS variables); the existing literal-value and contrast tests enforce this — extend, never weaken.
- WCAG 2.1 AA: body text ≥ 4.5:1, large text/UI ≥ 3:1, focus ring ≥ 3:1. Bright orange `#FB8005` never carries white text.
- Brand colour: orange from the logo, `#FB8005`. Existing ramps stay (primary = green, accent = orange, water = cyan, neutral = slate). New gold ramp (built with the same tool settings, OKLCH, Tailwind stops) — use exactly: 50 `#ffe896`, 100 `#ffcc70`, 200 `#efb14a`, 300 `#d69719`, 400 `#be7d00`, 500 `#a56500`, 600 `#8b4d00`, 700 `#713700`, 800 `#572100`, 900 `#3e0d00`, 950 `#240000`.
- No provincial seal, crest or government identity; the word "official" never appears; the independent-project disclaimer stays in every footer.
- Every figure keeps source, year and licence. Tables and charts stay view-only (no download links).
- Text, tables and the menu work without JavaScript; no horizontal overflow at 320 px; `aria-current="page"` on the current link; rem units and the text-scale meta stay.
- Page-weight budgets for HTML+CSS+JS stay (8 KB ordinary, 70 KB atlas, 90 KB chart pages); the hero image is budgeted separately: ≤ 200 KB at the largest desktop width, ≤ 80 KB at phone width.
- Images: free licence only (CC BY, CC BY-SA, CC0/public domain), stored in the repo, credited (author, licence, licence URL, source URL) under the hero and on the Sources page.
- No new runtime dependencies beyond what Astro ships (`astro:assets`/sharp are acceptable).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push from a task.
- Tests: run `npm test` from a terminal at `D:\Quirino_Glance` or Git Bash/PowerShell; a lowercase `d:` cmd path is handled by `tests/setup/same-vitest.ts`.

### UI checklist (every page task carries it)

Settled by the existing shared layer (level: the project's own shared pieces, used on every page):
1. Page holder: `src/layouts/Base.astro` → `SiteHeader` + `<main data-pagefind-body>` + `SiteFooter`. Never a page-local header/footer.
2. Colours, spacing, type, radius, shadow: semantic tokens from `tokens.css` only; no new literals in pages.
3. Repeated patterns (`.entries` cards, `.intro`, `.figures`, `.notes`, search form) live once in Base; pages never re-declare them.
4. Figures: `KeyFigure` (compact source + licence); series: `ChartWithTable`; tables: `DataTable`; missing: `PendingNotice`; credits: `SourceNote`.
5. Headings: one `h1` per page (the banner title), sections `h2`.
6. Links/buttons: brand button style from Base; visible `:focus-visible` ring.
7. What not to copy from the homepage into inner pages: the photo hero and the tiles (homepage only).

## Review Focus

1. **Keyboard and touch on the dropdowns** — Tab/Shift-Tab through every group, Escape closes, outside click closes, touch opens; nothing traps focus.
2. **No-JS menu** — with JavaScript off, every group's links are visible as a plain list and reachable.
3. **Hero text over the photo** — overlay keeps title, subtitle and credit ≥ 4.5:1 at 320 and 1280, and the hero still looks intentional with the image missing.
4. **Tile contrast and distinctness** — each tile's text passes AA; Economy tile is visibly different from the brand orange button.
5. **Image weight on phones** — the phone `srcset` candidate stays ≤ 80 KB and the browser picks it at 320 px.

Each line has a test in the owning task below.

---

### Task 1: Orange theme tokens and gold ramp

**Files:**
- Modify: `src/styles/tokens.css`
- Modify: `tests/contrast.test.ts`

**Interfaces:**
- Produces: palette tokens `--color-gold-50`…`--color-gold-950`; semantic tokens `--brand` (orange family), `--brand-strong` (deep orange passing ≥ 4.5:1 with white), `--on-brand` (white), `--link` (deep orange or slate, ≥ 4.5:1 on surface), `--tile-people-bg/fg` (green), `--tile-land-bg/fg` (cyan), `--tile-economy-bg/fg` (redder/deeper orange step, distinct from `--brand-strong`), `--tile-towns-bg/fg` (gold), `--banner-bg`, `--banner-fg`, `--hero-overlay` (colour used over the photo), `--hero-fallback-bg`.

- [ ] **Step 1: Write the failing contrast tests** in `tests/contrast.test.ts`: assert ratios — white on `--brand-strong` ≥ 4.5; `--link` on `--surface` ≥ 4.5; each tile fg on its bg ≥ 4.5; `--banner-fg` on `--banner-bg` ≥ 4.5; hero text (white) on `--hero-overlay` ≥ 4.5 (overlay treated as opaque worst case); `--tile-economy-bg` ≠ `--brand-strong` and differs by ≥ 1 ramp step; gold palette literals equal the Global Constraints values.
- [ ] **Step 2: Run** `npx vitest run tests/contrast.test.ts` — expect FAIL (tokens missing).
- [ ] **Step 3: Implement the tokens.** Pick `--brand-strong` as the lightest accent step with ≥ 4.5:1 against white; if that step reads red rather than orange, add one hand-tuned deep-orange palette token (in the palette layer, with a comment) and prove it in the test.
- [ ] **Step 4: Run** `npx vitest run tests/contrast.test.ts` — expect PASS. Run `npm test` — fix any test that asserted the old green brand only where the intent is unchanged.
- [ ] **Step 5: Commit** `feat: orange brand tokens, gold ramp, tile and hero tokens`.

### Task 2: Photo credits data and validation

**Files:**
- Create: `data/images.csv`, `tests/fixtures/*/images.csv` (header-only where fixtures need it)
- Modify: `src/lib/data.ts` (load + `validate`), `scripts/check-data.ts` if needed
- Create: `src/components/PhotoCredit.astro`
- Modify: `src/pages/sources.astro` (Photo credits section)
- Test: `tests/data.test.ts`, `tests/reference-pages.test.ts`

**Interfaces:**
- `data/images.csv` columns: `id,file,title,author,licence,licence_url,source_url,alt` (`alt` may be empty for decorative).
- `Dataset.images: ImageCredit[]`; `validate` errors (naming the file and row) when `file` missing on disk under `src/assets/photos/`, or `author`, `licence`, `licence_url`, `source_url` empty, or licence not one of `CC BY *`, `CC BY-SA *`, `CC0`, `Public domain`, or URLs not http(s).
- `PhotoCredit.astro` props: `{ image: ImageCredit }` → renders `Photo: <title> by <author>, <licence link>, via <source link>`.

- [ ] **Step 1: Failing tests**: valid row passes; each missing field and a non-free licence (e.g. "All rights reserved") fails with the file name in the message; Sources page lists a "Photo credits" section with every image row.
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implement** loader, validation, component, Sources section (empty-state sentence when no images).
- [ ] **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Commit** `feat: photo credits file, validation and Sources section`.

### Task 3: Choose and add the hero photo

**Files:**
- Create: `scripts/fetch-commons-image.ts` (run once by the maintainer; not part of build)
- Create: `src/assets/photos/<name>.jpg` (original, max 2400 px wide)
- Modify: `data/images.csv`, `docs/UPDATING.md`
- Test: `tests/commons-image.test.ts` (unit, no network)

**Interfaces:**
- `fetchCommonsImage(fileTitle: string): Promise<{ url, author, licence, licenceUrl, sourceUrl, title }>` using the Commons API `action=query&prop=imageinfo&iiprop=url|extmetadata` (send a descriptive User-Agent); `toImageRow(meta, id, file, alt)` → csv row; `isFreeLicence(shortName)`.

- [ ] **Step 1: Failing unit tests** for `isFreeLicence` (accepts "CC BY-SA 4.0", "CC BY 2.0", "CC0", "Public domain"; rejects "All rights reserved", "Fair use", empty) and `toImageRow` (strips HTML from Commons `Artist`, keeps licence URL).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Choose the photo**: browse Commons categories "Quirino Provincial Capitol" (Cabarroguis) first, then rivers/landscape under "Quirino (province)", "Cabarroguis", "Diffun". Requirements: free licence per `isFreeLicence`, landscape orientation, ≥ 1600 px wide, calm area for centred text, recognisably Quirino. Download via the script; record the row in `data/images.csv`. If nothing qualifies, record that in the task report and leave `images.csv` header-only (the hero falls back to the solid background).
- [ ] **Step 6: Run** `npm run check:data` — "Data OK".
- [ ] **Step 7: Commit** `feat: hero photo from Wikimedia Commons with credit`.

### Task 4: Header with dropdown menus, Data Bank button, search link; logomark recolour

**Files:**
- Modify: `src/config/site.ts` (nav becomes groups), `src/components/SiteHeader.astro`, `src/components/LogoMark.astro`, `public/favicon.svg`, `src/scripts/*` (only if the existing nav script needs changes)
- Test: `tests/site-config.test.ts`, `tests/guidance.test.ts`, `tests/pages.test.ts`, `tests/launch/a11y.spec.ts`

**Interfaces:**
- `site.nav: NavItem[]` where `NavItem = { label, href } | { label, items: { label, href }[] }`; plus `site.cta = { label: "Data Bank", href: "/data-bank" }` and `site.searchHref = "/search"`.
- Groups exactly: Home; About ▾ (About the project `/about`, Sources `/sources`, Glossary `/glossary`); Data ▾ (Data Bank overview `/data-bank`, then one link per category from `src/config/categories.ts`); Atlas `/atlas` (plain link); Towns ▾ (Towns overview `/towns`, then the six towns from `places.csv`); Plans & Reports `/plans-and-reports`; Contact `/contact`; Search link; CTA button.

- [ ] **Step 1: Failing tests**: config shape (no group has fewer than 2 items); built header HTML contains every link above on every page; without JS (static HTML) all group links are present and not `hidden`; `aria-current="page"` set on the current link and its group trigger marked (e.g. `aria-current="true"` or a class); CTA has brand button class; launch a11y spec: keyboard — Tab reaches each group trigger, Enter/Space opens, Escape closes and returns focus to the trigger, outside click closes (Review Focus 1); JS-disabled context shows all links (Review Focus 2); 320 px no overflow.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement.** Prefer native disclosure (`<details>/<summary>` or a `button` + `popover`), each group's list present in HTML; keep the existing whole-menu popover collapse for narrow screens; recolour LogoMark to sit on white with orange accent; matching favicon (palette hexes only).
- [ ] **Step 4: Run** `npm test` and `npm run test:launch` — PASS.
- [ ] **Step 5: Commit** `feat: grouped dropdown menu, Data Bank button, search link, orange logomark`.

### Task 5: Homepage hero and four tiles

**Files:**
- Create: `src/components/Hero.astro`, `src/components/TileBand.astro`
- Modify: `src/pages/index.astro`, `src/config/shown.ts` (tile figures listed so the pending report stays honest)
- Test: `tests/pages.test.ts`, `tests/components.test.ts`, `tests/launch/budget.test.ts`, `tests/launch/a11y.spec.ts`

**Interfaces:**
- `Hero.astro` props: `{ title: string; subtitle: string; cta: { label, href }; image?: ImageCredit }` — renders `<picture>`/`astro:assets` `<Image>` with `widths` (e.g. 480, 960, 1600, 2400), `sizes="100vw"`, explicit width/height, `loading="eager"`, `fetchpriority="high"`, modern format (avif/webp + jpg fallback), overlay via `--hero-overlay`, `--hero-fallback-bg` behind it, `PhotoCredit` under the text.
- `TileBand.astro` props: `{ tiles: { title, href, figure?: { indicator: string; place: string }, tone: "people"|"land"|"economy"|"towns" }[] }` — figure uses the same `latest()`/`formatValue()` and compact source line as `KeyFigure`; a tile without a figure shows title + arrow.
- Homepage tiles exactly: People → `/data-bank/social` figure `population`; Land & Maps → `/atlas` figure `land_area_km2`; Economy → `/data-bank/economic` no figure; Towns & Barangays → `/towns` figures `municipality_count` and `barangay_count` (shown "6 towns · 132 barangays").
- Title "Quirino at a Glance"; subtitle "Open data, maps and facts on Quirino province, in plain words."; CTA "Explore the Data Bank" → `/data-bank`.

- [ ] **Step 1: Failing tests**: homepage has exactly one `h1` in the hero; hero contains the subtitle and CTA; if `images.csv` has a hero row, the `<img>` has `srcset`, width, height and the credit text; with no image row (fixture) the hero renders without `<img>` and keeps the fallback background class; four tiles with the hrefs above, each a single link, tile figures show source + year + licence; tiles render no "official"; budget test: separate image budget — the largest hero candidate ≤ 200 KB and the smallest ≤ 80 KB, and at a 320 px viewport the loaded image ≤ 80 KB (Review Focus 5); a11y spec at 320 and 1280 passes, plus a computed-contrast check of hero text over the overlay (Review Focus 3) and tile text (Review Focus 4).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the components and homepage order: Hero → TileBand → Key figures → Search → (no stories section).
- [ ] **Step 4: Run** `npm test`, `npm run test:launch` — PASS.
- [ ] **Step 5: Commit** `feat: homepage photo hero and colour tiles`.

### Task 6: Inner-page banners and footer credits

**Files:**
- Create: `src/components/PageBanner.astro`
- Modify: every page in `src/pages/**` except `index.astro` (replace the page `h1` with `PageBanner`), `src/components/SiteFooter.astro` (link "Photo credits" → `/sources#photo-credits`)
- Test: `tests/pages.test.ts`, `tests/reference-pages.test.ts`, `tests/towns.test.ts`, `tests/data-bank.test.ts`, `tests/atlas.test.ts`

**Interfaces:**
- `PageBanner.astro` props: `{ title: string; lede?: string; crumbs?: { label, href }[] }` — slim band using `--banner-bg/fg`, holds the page's only `h1`.

- [ ] **Step 1: Failing tests**: every built page (all 22+) has exactly one `h1`, inside `.page-banner` except the homepage; no page declares its own header/footer or repeats Base's shared CSS; footer links to `/sources#photo-credits`; no page lost its existing sections (compare section headings list before/after for Data Bank, a category, Atlas, Towns, a town, Sources, About, Glossary, Plans, Contact, Search).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**; keep page-specific CSS minimal; re-read the UI checklist before each page.
- [ ] **Step 4: Run** `npm test`, `npm run test:launch` — PASS.
- [ ] **Step 5: Commit** `feat: orange page banners on inner pages, footer photo credits link`.

### Task 7: Visual check, docs, and wrap-up

**Files:**
- Modify: `docs/UPDATING.md` (images.csv, how to add/replace a photo, licence rules), `README.md` (look and credits)
- Test: none new (verification task)

- [ ] **Step 1:** `npm run check:data`, `npm run build`, `npm test`, `npm run test:launch` — all PASS.
- [ ] **Step 2:** Playwright screenshots of `/`, `/data-bank`, `/data-bank/social`, `/atlas`, `/towns`, `/towns/aglipay`, `/sources`, `/search` at 320 and 1280, plus the open menu at 320 and an open dropdown at 1280, into the scratchpad; read every screenshot; fix any overlap, overflow or unreadable text found.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4: Commit** `docs: photos and the new look`.
