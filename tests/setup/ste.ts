import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";

// Phrasal verbs that ASD-STE100 does not allow. Shared by the data test and the page tests.
export const PHRASAL = ["leave out", "leaves out", "left out", "leaving out", "set up", "sets up", "carry out", "carries out", "find out", "finds out", "point out", "points out", "make up", "makes up", "take up", "takes up", "turn into", "turns into", "turned into", "made up of", "is made up", "add up", "adds up", "added up", "sign up", "signs up", "signed up"];

export const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export const docOf = (root: string, path: string): Document => new JSDOM(readFileSync(`${root}/${path}/index.html`, "utf8")).window.document;

// The text blocks of a built page. With skipRefs, the numbered source list (names are quoted titles) is left out.
export const steBlocks = (d: Document, opts: { skipRefs?: boolean } = {}): string[] =>
  [...d.querySelectorAll("main p, main li, main caption, main th, main td, main h1, main h2, main h3, main figcaption")]
    .filter((e) => !(opts.skipRefs && e.closest("ol.refs")))
    .map((e) => squash(e.textContent));

export const steSentences = (block: string): string[] => block.split(/(?<=[.!?])\s+/).filter(Boolean);

export const longSentences = (blocks: string[], max = 25): string[] => blocks.flatMap(steSentences).filter((s) => s.split(" ").length > max);

export const phrasalHits = (text: string): string[] => PHRASAL.filter((p) => new RegExp(`\\b${p}\\b`, "i").test(text));

// The STE checks cover sentence length (25 words), a list of phrasal verbs and "FY" only.
// They do not check passive voice or grammar, so a person must still read the text.
export function steTabSuite(path: string): void {
  describe(`${path} text follows ASD-STE100 (checked on the built page)`, () => {
    for (const root of ["dist", "dist-fixture", "dist-pending"]) {
      const doc = docOf(root, path);
      it(`${root}: no sentence has more than 25 words`, () => {
        expect(longSentences(steBlocks(doc, { skipRefs: true }))).toEqual([]);
      });
      it(`${root}: no phrasal verb from the shared list, and no "FY"`, () => {
        const text = steBlocks(doc).join(" ");
        expect(phrasalHits(text)).toEqual([]);
        expect(text).not.toMatch(/\bFY\b/);
      });
    }
    it("catches a long sentence and a phrasal verb (self check)", () => {
      expect(longSentences(["One two. " + "word ".repeat(26).trim() + "."])).toHaveLength(1);
      expect(phrasalHits("This site leaves out the year")).toEqual(["leaves out"]);
    });
  });
}
