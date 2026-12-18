import { describe, expect, it } from "vitest";
import { loadData, loadGlossary } from "../src/lib/data";
import { phrasalHits } from "./setup/ste";

// Quoted source titles stay as the source wrote them (CLAUDE.md), so a listed phrasal verb inside a title is allowed.
// Keep this list small: one source id, with the reason.
const TITLE_ALLOWLIST: Record<string, string[]> = {
  // (none yet)
};

describe("site text in the data files follows ASD-STE100", () => {
  it("every sources.csv name and every glossary definition has no listed phrasal verb and no FY", () => {
    const data = loadData("data");
    const hits = [
      ...data.sources.map((s) => ({ id: s.id, text: s.name })),
      ...loadGlossary("data").map((g) => ({ id: g.id, text: g.definition })),
    ].flatMap(({ id, text }) => [...phrasalHits(text), ...(/\bFY\b/.test(text) ? ["FY"] : [])].filter((h) => !(TITLE_ALLOWLIST[id] ?? []).includes(h)).map((h) => `${id}: ${h}`));
    expect(hits).toEqual([]);
  });
  it("catches a phrasal verb (self check)", () => {
    expect(phrasalHits("This site leaves out the year")).toEqual(["leaves out"]);
  });
});
