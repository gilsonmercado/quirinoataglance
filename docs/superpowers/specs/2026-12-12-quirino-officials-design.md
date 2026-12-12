# Quirino at a Glance — Elected leaders (officials) (Stage 3, part 3, option A)

## Intent and why

The owner wants an open website with all the data about Quirino. Part 3 was "government (officials, local budget, voters)". Research on 12 December 2026 found: the Bureau of Local Government Finance refuses automated access (HTTP 403) and the Department of Budget and Management publishes its local-government tables only as very wide PDFs with blank cells, where a wrong-column figure is likely; no official voter table by town was found. The owner chose **option A: officials only**. Local government income, expenditure and income class stay "Data pending"; voters and election results stay out.

## Goals

1. A Government page lists the governor, vice governor and representative of the province, and the mayor and vice mayor of each of the six towns, each with party, source and the date of the results.
2. Each town page shows its mayor and vice mayor.
3. The names live in one small spreadsheet-style file the owner edits after each election.

## Non-goals

Votes and percentages, other officials (provincial board, councillors, barangay captains), terms of office, photos, local budget, income class, registered voters, election results.

## Anti-goals

- A wrong name for a mayor, or a name shown as final when it comes from partial, unofficial results. The source line must say what the names are based on.
- Treating "Quirino", the town in Isabela, Ilocos Sur or Sultan Kudarat, as ours.
- A page that breaks the weight budget (ordinary 8 KB, town 8.5 KB tier for `/towns/` only; town pages are in the 90 KB chart tier).

## Source (checked 12 December 2026)

| Offices | Source | What it is |
|---|---|---|
| Governor, vice governor | Rappler 2025 local race page for Quirino and Wikipedia "2025 Quirino local elections" (cites COMELEC ballot lists) | both unopposed: Dakila Cua (PFP), Jojo Vaquilar (PFP) |
| Representative, lone district | Rappler town pages | Midy Cua (LAKAS) |
| Mayor, vice mayor of each town | Rappler `ph.rappler.com/elections/2025/local-race/quirino/<town>`, "partial, unofficial" results from the COMELEC media server as of 15 May 2025, 100.00% of precincts reporting; no page says proclaimed | see table |

| Town | Mayor | Vice mayor |
|---|---|---|
| Aglipay | Jerry Agsalda (NPC) | Warlita Alberto (NPC) |
| Cabarroguis | Avelino Agustin Jr. (PFP) | Francisco Dulnuan Jr. (PFP) |
| Diffun | May Calaunan (PFP) | Marlito Corpuz (PFP) |
| Maddela | Lippuok Tolentino (NPC) | Junjun Salvador (IND) |
| Nagtipunan | Noel Lim (NPC) | Arnel Fiesta (NPC) |
| Saguday | Jerry Pagbilao (PFP) | Ric Cadiente (PFP) |

These come from one snapshot. **The owner must check every name against an official source (for example the provincial or town office) before this goes live.** Nothing is pushed until the owner says so.

## Approaches considered

- **A. Own spreadsheet file `data/officials.csv` plus a Government page (chosen).** The existing figure files only hold numbers, and names are not figures.
- **B. Add text values to `observations.csv`.** Changes the number-only rules every page and check relies on, for six names.
- **C. Type names into page templates.** Exactly what the site avoids: hard to update, no source or date.

## Design

```
Government (own page, /government/)          banner: Government
  Province:  Governor · Vice governor · Representative   (name, party)
  Towns:     table  Town | Mayor | Vice mayor  (party in brackets)
  Source note: "Elected 12 May 2025. Names are from early election results
                (15 May 2025), not a proclamation list; check with the town hall."  + source and licence
  Local government money / income class: Data pending (existing notice)

Town page:  "Local government" section: Mayor · Vice mayor, same note
```

`data/officials.csv` columns: `place` (place id: `quirino` or a town), `office` (`governor`, `vice-governor`, `representative`, `mayor`, `vice-mayor`), `name`, `party`, `source` (source id), `as_of` (date YYYY-MM-DD the results were read). `npm run check:data` stops on: an unknown place or source, an office not allowed for that place (province offices only on `quirino`; mayor and vice mayor only on towns), a missing name or date, a town without both offices, two rows for the same place and office.

The generic Data Bank list for Government keeps the barangay and municipality counts; its pending items `governor_text`, `vice_governor_text` and `legislative_district_text` are removed from `data/indicators.csv` (officials are shown from the new file), and the pending report stays truthful.

## Constraints

Static site; no new dependencies; colours from tokens only; WCAG 2.1 AA; 320 px and no JavaScript; page-weight budgets are not raised; the site's tests reject the letters "official" anywhere on a page (so also "officials" and "unofficial"): the page and its notes say "elected leaders" and "early election results"; every name shows source and date; view-only.

## Left to the builder

File and loader names; whether `/government/` is linked from the Data Bank Government category (measure first: that page has about 198 B spare) or from the menu; the glossary entries; exact note wording within the meaning above.
