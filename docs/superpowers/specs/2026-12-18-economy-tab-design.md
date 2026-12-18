# Quirino at a Glance — Economy tab (province tabs, increment 4)

Addendum to `docs/superpowers/specs/2026-12-13-quirino-tabs-design.md`. Everything there still holds. Increments 1–3 (People, Places, Land) are live.

## Intent

A reader should be able to answer, without leaving the tab: how big Quirino's economy is and how fast it grows; what it earns per person; which industries the money comes from; how many people are poor; what the farms produce; and how much the provincial government takes in and spends. This covers scene.ph's "Economy" section (Appendix A of the main spec) in our own look and words.

## What the owner decided (18 December 2026)

"psa da", read back to him as: build Economy from the Philippine Statistics Authority (PSA) and the Department of Agriculture (DA) as the original sources. He approved the proposed design ("ok"): contents and order below, no chart library, PSA first, DA (its regional office or bureaus) for farm figures PSA does not publish for Quirino, BLGF for provincial government money, scene.ph only as a cited and marked fallback, a second source credited where one exists (as on Land), the old Economy address forwards, a measured page budget under the 20 KB tab cap, and he is asked before the Sources page budget (10 KB) is raised.

## Approaches considered

1. **Rebuild the existing Economy page as a tab with the increment-1 components (chosen).** Bars, lines and tables drawn at build time; no chart library. Cost: no hover tooltips; the tables carry the numbers.
2. **Keep the Chart.js page and add blocks.** Rejected: stays in the 90 KB chart tier and needs JavaScript, unlike the other tabs.
3. **Farm figures from scene.ph or news reports.** Rejected while PSA OpenSTAT and DA publish them.

## The Economy tab (`/data-bank/economy/`), in this order

1. **Banner** "Economy", lede computed: size of the economy and its growth in the newest year.
2. **Key figures** (cards): size of the economy, per person, growth in a year, people below the poverty line. Each with its source mark; "Data pending" if missing.
3. **Size and growth:** the size of the economy by year (bars or line) and growth by year (bars, negative years shown below the line, e.g. 2020), each with its table. Plain note: in the money of each year (current prices).
4. **Per person:** by year, with table.
5. **Where the money comes from:** industries, biggest first (BarList), newest year, with table; share of the total computed.
6. **Poverty:** share of people below the poverty line, 2018, 2021, 2023, with PSA's margin of error and the poverty line per person where PSA gives them; PSA's caution note on less precise estimates kept.
7. **Farming:** rice (palay) and corn harvests by year (line, newest-first table), plus the main other crops, livestock and poultry, and fish where PSA OpenSTAT or DA publish them for Quirino (newest year, with table). Each figure cited to PSA or DA; a DA figure that repeats a PSA one is a second credit, not a second number.
8. **Provincial government money:** income and spending, newest fiscal year (BLGF), and the province's income class (Department of Finance / PSA PSGC). Not checked → marked.
9. **Sources for this page.**

The Economy category page (`/data-bank/economic`) forwards to `/data-bank/economy/`. The tab bar, the Data menu and the Data Bank index card point to the new address. Every indicator the old page showed appears with a value or "Data pending".

## New data, each checked against its original source

- **Already stored (PSA OpenSTAT):** GDP 2018–2025, growth, per person, industries, poverty 2018/2021/2023, rice and corn 1987–2025. Re-check the newest values against scene (₱28.5 billion; 6.3%; ₱134,518; 10.2%).
- **Poverty margin and poverty line:** PSA OpenSTAT 0041F3DF02A (scene: 7.5–12.9%, ₱29,189 for 2023).
- **Other crops, livestock and poultry, fish:** PSA OpenSTAT agriculture tables for Quirino; DA Regional Field Office 02 or DA bureaus where PSA has no Quirino figure.
- **Provincial income and spending, income class:** BLGF (scene: income ₱2.2 billion FY2025, spending ₱1.4 billion; 1st income class). If BLGF cannot be read, scene.ph, cited and marked.
- Every figure: downloaded page or file, the number found in the raw text, recorded in `docs/checks/economy-tab.md`; a second source credited where one exists; our own wording, checked for no 5-word run shared with scene.ph.

## Constraints specific to this tab

- **Page size:** measured gzip rounded up to the next 0.5 KB, never above 20 KB; over → stop and ask.
- **Sources page:** at 10,059 of 10,240 B. If the new sources push it over, stop and ask the owner; do not raise it.
- No chart library, no `data-chart`, no JavaScript charts. Existing tokens and increment-1 components (KeyFigure, BarList, LineSvg, DataTable, RefMark, RefList, PendingNotice).
- 360 px: no sideways page scroll. The word "official" never appears in page text.

## Non-goals

Town-level economy figures; prices, wages or jobs (no source chosen); projections; changing the town pages.

## Anti-goals

- A figure in the money of one year compared with another year's money without saying so.
- A DA and a PSA figure for the same thing shown as two different facts.
- scene.ph's figures presented as checked by this site.

## Left to the builder

Which other crops, livestock and fish to show (up to 8, the biggest by volume in the newest year PSA or DA gives); line or bars for each series; how growth below zero is drawn.

## Owner instructions added 18 December 2026

- "if there is a PSA data use the PSA data": where PSA publishes a figure for Quirino, the PSA figure is the one shown. DA, BLGF or others are shown only where PSA has no figure, or credited as a second source when they agree with PSA. If another source differs from PSA, the PSA figure is shown and the difference is recorded in the check file only.
- "in sentence or descriptions always use ASD-STE100": every sentence and description on the tab (lede, notes, captions, labels, pending and credit lines) follows ASD-STE100 Simplified Technical English (see `CLAUDE.md`). Names, source titles and units are not changed. This is a standing rule for all later work.
