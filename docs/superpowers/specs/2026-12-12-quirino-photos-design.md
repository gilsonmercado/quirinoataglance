# Quirino at a Glance — Photos and featured places (Stage 4)

## Intent and why
The site is all tables. The owner wants it to feel like Quirino: real photos of real places, and a few short featured stories, with every photo free to reuse and fully credited. Agreed with the owner on 12 December 2026: photos come from Wikimedia Commons only; start with a few well-chosen photos where Commons is strong; no gallery for towns that have none.

## What the research found (12 December 2026, Commons categories)
- Cabarroguis (about 200 wide photos, nearly all public domain: church, town hall, streets) and Diffun (about 200, nearly all public domain, many of the church) are well covered.
- Casecnan Protected Landscape (Maddela/Nagtipunan area): about 50 wide photos, CC BY-SA 3.0. Quirino Water Sports and Tourism Complex: 12 wide photos, CC BY-SA 4.0. Quirino province in general: 3 wide, CC BY-SA 4.0.
- Aglipay, Maddela, Nagtipunan, Saguday: only maps, flags and small pictures. No usable town photos.
- The Commons API rate-limits fast scripts: use a User-Agent and slow requests.
- Today the site has one photo (the home page hero, `data/images.csv` row `hero`), the free-licence rule (`src/lib/images.ts`, CC BY, CC BY-SA, CC0, public domain only), `scripts/fetch-commons-image.ts` and a PhotoCredit component.

## Goals
1. Photos on the Cabarroguis and Diffun town pages (one each, near the top), credited with title, author, licence link and source link.
2. A new page "Featured places" (`/places/`) with three to five short cards (for example Casecnan Protected Landscape, Quirino Water Sports and Tourism Complex, Saint Mark the Evangelist Parish Church in Cabarroguis, or whatever the builder verifies has good photos and a citable source): one photo, a title, two or three plain sentences, and the source of those sentences, each linked.
3. Every sentence in a story comes from a source the builder opened and read, paraphrased, with the source named on the card. A claim that cannot be verified is left out.
4. Photos never slow the site: modern formats, several widths, lazy loading below the first screen, explicit width and height.

## Non-goals
Galleries, slideshows, lightboxes, photo uploads, user photos, photos of the four small towns, video, maps of photos, tourism listings with prices or opening hours, photos of identifiable people (leave out photos whose main subject is a person or child), anything not free-licensed.

## Anti-goals
- A photo with a missing or wrong credit, or an unfree licence (NC, ND, fair use, all rights reserved).
- A photo that does not show what its caption says (wrong town, wrong building): the builder must look at each photo before using it.
- Story text copied from a source's wording instead of paraphrased, or claims in the site's own voice with no source.
- Photos that blow the page-weight budgets or push content sideways at 320 px.

## Rules settled before planning (designer's calls)
1. **Photo data.** More rows in `data/images.csv` (same columns). Ids: `town-<town id>` for a town page photo (e.g. `town-cabarroguis`, `town-diffun`), `place-<slug>` for a featured place. `alt` is required (not empty) for every row except `hero`, and must describe what is visible, in one plain sentence; the builder views each image to write it. `check:data` stops on a missing file, a non-free licence (existing rule), an empty author, or an empty alt where required.
2. **Fetching.** Use `scripts/fetch-commons-image.ts` (it refuses non-free licences), one request at a time with a pause, with a User-Agent. Photos are stored in `src/assets/photos/` (already the convention), resized by Astro at build time. The raw files must be at most 3 MB each (resize before committing if needed; keep the aspect ratio).
3. **Photo component.** One shared `Photo` component (lazy, `Picture` with avif/webp/jpg, widths 480/960/1600, sizes for the layout, explicit dimensions, alt, then the existing credit line). Reused by the town pages and the places page. The hero keeps its own component.
4. **Stories data.** `data/stories.csv`: `id,title,text,image,source,source_url`. `image` is an id in `images.csv`; `source` and `source_url` name where the text came from (a source id in `sources.csv`, like history). Loader and checks mirror `data/history.csv` (`src/lib/history.ts`): missing file, empty field, unknown image id or source id, duplicate id stop `check:data`. A story's source is added to `sources.csv` and, as with history, sources used only by the stories page are listed on `/places/` and not on `/sources/` (that page is full).
5. **Menu.** "Featured places" goes in an existing dropdown (not a new top-level link; the 1280 px header must not break). The builder picks the dropdown (Towns or About).
6. **Page weight.** `/places/` and the town pages stay within their existing gzip budgets (HTML, CSS, JS); images are not counted there but have their own limits: every `<img>` has width, height, a non-empty alt (except decorative) and lazy loading unless it is in the first screen; no served candidate is larger than 200 KB; the 480 px candidate is at most 60 KB (a test measures them from the build, as the hero test does). Budgets are never raised.
7. **Credits.** Each photo shows its credit next to it. The credit text uses only what `images.csv` holds. Licence-required notices are not shortened.
8. **The word "official"** never appears in page text, including in credits and story text.

## Constraints
Static site; tokens only for colour; WCAG 2.1 AA (alt text, contrast, focus); 320 px with no sideways scroll; works without JavaScript; plain language; independent-project disclaimer unchanged; no provincial seal.

## Left to the builder
Which photos and which featured places (subject to the rules above and what is verifiable), the card layout, caption wording, the dropdown, test details.
