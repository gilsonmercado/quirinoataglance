# How to update Quirino at a Glance

This guide is for one person who looks after the site. You do not need to be a programmer. Everything on the site comes from a few spreadsheet-style files in the `data` folder. You change a file, run two checks, and copy the result to a web host.

## 1. One-time setup

1. Install Node.js from https://nodejs.org. Pick a version that is **22.22.2 or newer in the 22 line, 24.15.0 or newer in the 24 line, or 26 and above**. The site's tests need one of these. The simplest choice is the current "LTS" download. The site was built and checked with Node 24.
2. Open a terminal in the project folder (on Windows: open the folder, click the address bar, type `cmd` and press Enter).
3. Run `npm install`. It downloads what the site needs. It takes a few minutes the first time.
4. Set your own name for the project history (see "Your name in the history" below).

To see what Node you have, run `node -v`.

## 2. Change the figures

The figures live in the `data` folder as `.csv` files. Open them with Excel or Notepad. If you use Excel, save as "CSV UTF-8 (Comma delimited)" and keep the file name.

### observations.csv (the figures)

One row for each place, each indicator and each year. Columns:

| Column | What to put |
| --- | --- |
| `place` | The place id from `places.csv`, such as `quirino` or `diffun` |
| `indicator` | The indicator id from `indicators.csv`, such as `population` |
| `year` | Four digits, such as `2020` |
| `value` | A plain number, no commas, no units, no `%` sign. Leave it **empty** if the figure is not known: the site then shows "Data pending" |
| `source` | The source id from `sources.csv` |
| `licence` | How the source says the data may be reused. **Required** when there is a value |

Rules:

- Never put the same place, indicator and year on two rows.
- Enter rates exactly as the source published them (for example `1.25` for 1.25%). Do not calculate your own.
- Never type `0` for "unknown". Leave it empty.
- A row with a value needs both a source and a licence.

### Other files

- `places.csv`: the province and its towns (`id`, `name`, `type`, `psgc`). `type` is `province` or `municipality`.
- `indicators.csv`: what is measured (`id`, `category`, `label`, `unit`, `decimals`, `glossary_id`). `category` is one of economic, social, infrastructure, environmental, institutional, other.
- `sources.csv`: every source used (`id`, `name`, `url`, `licence`). **To add a source:** add one row, with a short `id` (letters, numbers, dashes), the name people would recognise, the web address, and the licence.
- `documents.csv`: the Plans & Reports page (`title`, `year`, `url`, `description`). **To add a document:** add one row with a link to where the document is published. The site links to it; it does not copy it.
- `glossary.csv`: plain-language definitions (`id`, `term`, `definition`). **To add a glossary term:** add a row. If it explains an indicator, put the same `id` in that indicator's `glossary_id` column in `indicators.csv`.

## 3. Check, build, preview

Run these in the terminal, in order:

1. `npm run check:data` checks the files for mistakes. It prints "Data OK" or tells you the file and row to fix. Fix every message before going on.
2. `npm run build` builds the site into the `dist` folder.
3. `npm run preview` shows the built site on your own computer. Open the address it prints (usually http://localhost:4321) and look at a few pages.

Optional, before a big publish: `npm run test:launch` checks for dead links, accessibility problems, heavy pages and leftover placeholder text. `npm test` runs the full set of project tests.

To see what is still empty, run `npm run report:pending`. It lists every figure with no value, by category and by town, and prints a count.

## 4. Publish

The finished site is the **`dist` folder**. Any web host that serves plain files can use it. The simplest is Netlify drag-and-drop:

1. Run `npm run build`.
2. Go to https://app.netlify.com/drop and sign in.
3. Drag the `dist` folder onto the page. Netlify gives you an address. You can later attach your own domain in Netlify's settings.
4. To update, build again and drag the new `dist` folder onto the same site's "Deploys" page.

GitHub Pages and Cloudflare Pages also work with the same `dist` folder.

## 5. Change the site name or contact email

Open `src/config/site.ts` in Notepad.

- Site name: change the text after `name:`.
- Contact email: inside the `site` block, add a line `contact: { email: "you@yourdomain" },` (the file has a comment showing where). Until then the Contact page says no public email is set.

Then run the check and build again.

## Your name in the history

The project keeps a history of changes (git). It is currently set to a placeholder name: `Quirino at a Glance <noreply@localhost>`. Before you push to a shared place such as GitHub, set your own so the history says who made each change:

```
git config user.name "Your Name"
git config user.email "you@yourdomain"
```

This only affects this project folder. If you leave the placeholder, every change will be credited to a name that is not you.

## What is still missing

The site is built, but **no figures have been entered yet**, so every number shows "Data pending". Many official sites refused automated downloads, so the files could not be fetched by program. The way forward: download each file in a normal web browser, then either type the figures into `observations.csv` or give the files to someone (or an assistant) to enter them. Run `npm run report:pending` for the exact list.

| What is needed | Where it comes from |
| --- | --- |
| Population, households and age groups for the province and each town | Philippine Statistics Authority (PSA) census tables |
| Land area | PSA |
| Codes (PSGC) and number of barangays | Philippine Standard Geographic Code (PSGC), published by PSA |
| Poverty and economic output (GDP) | PSA |
| Local government finance (income and spending) | Bureau of Local Government Finance (BLGF) |
| Officials (governor, vice governor, mayors) | Department of the Interior and Local Government (DILG) |
| Climate (rainfall, temperature) | PAGASA |
| Registered voters | COMELEC |
| Public places (schools, clinics and similar) | OpenStreetMap |

The town boundaries on the Atlas are already in place (geoBoundaries, 2020). When you add a figure, also add its source to `sources.csv` and the licence to the row.

## If something goes wrong

- `npm run check:data` shows a row number: open the named file and look at that row (the row after the header is row 1).
- `npm run build` fails with a data message: run the data check first.
- Need to undo a change: you can restore the file from the project history, or ask whoever set the project up.
