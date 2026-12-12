# Photos and Featured Places Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add credited Commons photos to the Cabarroguis and Diffun town pages and a sourced "Featured places" page.

**Architecture:** A shared `Photo` component built on the existing image data (`data/images.csv`, `src/lib/images.ts`), a stories CSV with a loader/checker mirroring `src/lib/history.ts`, one new page `/places/`, and town pages that show a photo when images.csv has a `town-<id>` row.

**Tech Stack:** Astro 7 (`astro:assets` Picture), TypeScript, Vitest, Playwright launch tests, csv-parse.

**Spec:** docs/superpowers/specs/2026-12-12-quirino-photos-design.md

## Global Constraints

- Static site; tokens only for colour; WCAG 2.1 AA; 320 px no sideways scroll; works without JavaScript; plain language.
- Page-weight budgets (gzip) never raised: ordinary 8192 B, town tier 8704 B (/towns/ index only), chart tier 92160 B (town pages ~85 KB). Photos are not counted in those, but have their own limits (Task 1).
- Photos: free licence only (CC BY, CC BY-SA, CC0, public domain, per `src/lib/images.ts`); author and licence link shown; no photos whose main subject is a person or child; the implementer looks at every photo before using it (view the file) and checks it shows what it is labelled.
- Commons API rate-limits: User-Agent header, one request at a time, pause 2–3 s between requests, retry after a pause on "too many requests". Downloaded files are untrusted data.
- The letters "official" (any form) never appear in page text, credits or story text. Story text is paraphrased from sources the implementer opened; unverifiable claims left out.
- Never add dependencies. `/sources/` is full (333 B spare): sources used only by stories are listed on `/places/`, not on `/sources/` (mirror what history does).
- Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Delete `node_modules/.vitest-cache` before final runs. Commands: `npm test`, `npm run typecheck`, `npm run check:data`, `npm run build`, `npm run test:launch`.

## Review Focus

- A photo with the wrong credit, wrong licence, or not showing what its alt/caption says.
- Missing or empty alt text; layout shift (no width/height); sideways scroll at 320 px.
- Image weight: candidates over 200 KB or a 480 px candidate over 60 KB; photos loaded eagerly below the fold.
- A story sentence not supported by its cited source, or too close to the source's wording.
- Town page gzip size after adding the photo block; towns without a photo unchanged.

---

### Task 1: Photo component, data rules, image-weight tests

**Files:**
- Create: `src/components/Photo.astro`, `tests/photos.test.ts`, `tests/launch/photos.spec.ts` (or extend `tests/launch/budget.test.ts` in its style)
- Modify: `src/lib/images.ts` (an `imageById(images, id)` lookup if none exists; alt/author checks), `scripts/check-data.ts` or `src/lib/data.ts` (wire the new image checks the way existing image checks are wired), `docs/UPDATING.md` (adding a photo, the new id conventions and rules), `README.md` if it lists components

**Interfaces:**
- Produces: `Photo.astro` props `{ image: ImageCredit; sizes: string; loading?: "lazy" | "eager"; class?: string }` — renders `Picture` (avif, webp, jpg fallback; widths 480/960/1600) with explicit width/height from the file and `alt` from the row, followed by the existing `PhotoCredit`.
- Produces: `checkImages(images: ImageCredit[], files: string[]): string[]` error list: missing file in `src/assets/photos/`, non-free licence, empty author, empty alt for any id other than `hero`, duplicate id.

- [ ] **Step 1: Write failing tests**: `checkImages` returns an error for each rule above and `[]` for a valid list; a component test renders `Photo` and asserts `width`/`height`/`alt`/`loading="lazy"` and the credit text.
- [ ] **Step 2: Run** `npx vitest run tests/photos.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `checkImages`, wire it into `check:data` (the existing hero row must still pass), and the `Photo` component; document in `docs/UPDATING.md`.
- [ ] **Step 4: Add the launch-level image-weight test** (style of the hero test in `tests/launch/budget.test.ts`): for every `<img>`/`srcset` on the built pages other than the hero, measure the files on disk: no candidate over 200 KB, the 480 px candidate at most 60 KB, every `<img>` has width, height, alt (non-empty unless decorative) and `loading="lazy"`.
- [ ] **Step 5: Run** `npm test`, `npm run typecheck`, `npm run check:data`, `npm run build` — expect PASS; commit.

### Task 2: Featured places page

**Files:**
- Create: `data/stories.csv`, `src/lib/stories.ts`, `src/pages/places.astro`, `tests/stories.test.ts`, `tests/places-page.test.ts`
- Modify: `data/images.csv` (the place photos), `src/assets/photos/*` (the files), `data/sources.csv` (story sources), `scripts/check-data.ts`, `src/lib/nav.ts` or `src/config/site.ts` (menu entry), `docs/UPDATING.md`, `README.md`

**Interfaces:**
- Produces: `type Story = { id: string; title: string; text: string; image: string; source: string; source_url: string }`; `loadStoriesOrEmpty(dir: string): Story[]`; `checkStories(stories: Story[], imageIds: string[], sourceIds: string[]): string[]` — errors: empty field, unknown image id, unknown source id, duplicate id.
- Consumes: `Photo.astro`, `ImageCredit` (Task 1); `defaultDir`, `loadData`; the history pattern for hiding story-only sources from `/sources/`.

- [ ] **Step 1: Write failing tests** for `checkStories` (one error per rule, `[]` when valid) and for the page: three to five cards, each with a photo (alt, credit), a title, text, and a linked source; no `/official/i`; story-only sources not listed on `/sources/` but listed on `/places/`.
- [ ] **Step 2: Run** the two test files — expect FAIL.
- [ ] **Step 3: Choose and fetch photos** for three to five featured places from Commons (candidates: Casecnan Protected Landscape, Quirino Water Sports and Tourism Complex, Saint Mark the Evangelist Parish Church in Cabarroguis; swap any for one with better verified material), using the fetch script one request at a time; view every photo; write alt text; read a source for each place and write two or three paraphrased sentences; add sources rows and `data/stories.csv`. Report what was left out and why.
- [ ] **Step 4: Implement** `src/lib/stories.ts`, wire `checkStories` into `check:data`, build `places.astro` (banner, cards, "Sources for this page" list like the History page), add the menu entry in an existing dropdown (verify the 1280 px header with the launch tests), and the `/sources/` filter for story-only sources.
- [ ] **Step 5: Run** `npm test`, `typecheck`, `check:data`, `build`, `test:launch` (rerun once on a network-suspended error) — expect PASS with no budget changed; document and commit.

### Task 3: Town page photos

**Files:**
- Modify: `src/pages/towns/[town].astro`, `data/images.csv`, `src/assets/photos/*`, `docs/UPDATING.md`, relevant tests (`tests/towns.test.ts` etc.)

**Interfaces:**
- Consumes: `Photo.astro`, `ImageCredit`, the image rows with id `town-<town id>`.
- Produces: a town page shows the photo (first screen: eager only if it is above the fold, otherwise lazy) when `images.csv` has `town-<id>`; towns without a row render exactly as before.

- [ ] **Step 1: Write failing tests**: the Cabarroguis and Diffun pages show a photo with non-empty alt and a credit with licence and source links; Aglipay (no photo) has no `<img>` and is byte-identical to before apart from nothing else changing (assert no photo block).
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Choose and fetch** one photo each for Cabarroguis and Diffun (view them; not people-centred; shows what the alt says), add rows `town-cabarroguis`, `town-diffun` with alt and credit, and implement the town page photo block.
- [ ] **Step 4: Run** `npm test`, `typecheck`, `check:data`, `build`, `test:launch` — expect PASS; town pages remain within the 92160 B gzip chart-tier budget; no budget changed.
- [ ] **Step 5: Update** docs and commit.
