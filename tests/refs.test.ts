import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { createRefs } from "../src/lib/refs";
import RefMark from "../src/components/RefMark.astro";
import RefList from "../src/components/RefList.astro";

const sources = ["a", "b", "c"].map((id) => ({ id, name: `Source ${id}`, url: `https://example.org/${id}`, licence: "No licence stated by PSA; attributed to PSA" }));

describe("createRefs", () => {
  it("numbers in order of first mark", () => {
    const r = createRefs(sources);
    expect(r.mark(["a", "b"])).toEqual([1, 2]);
    expect(r.mark(["b", "c"])).toEqual([2, 3]);
    expect(r.list().map((x) => [x.n, x.source.id])).toEqual([[1, "a"], [2, "b"], [3, "c"]]);
  });
  it("throws on unknown id", () => {
    expect(() => createRefs(sources).mark(["zzz"])).toThrow();
  });
});

describe("RefMark and RefList", () => {
  it("RefMark links anchors", async () => {
    const c = await AstroContainer.create();
    const html = await c.renderToString(RefMark, { props: { n: [2, 3] } });
    expect(html).toContain('href="#ref-2"');
    expect(html).toContain("[3]");
    expect(html).toContain('class="ref"');
  });
  it("RefList item carries the licence", async () => {
    const c = await AstroContainer.create();
    const html = await c.renderToString(RefList, { props: { items: [{ n: 3, source: sources[2], years: "2020" }] } });
    expect(html).toContain('id="ref-3"');
    expect(html).toContain("none stated by PSA");
    expect(html).toContain("https://example.org/c");
    expect(html).toContain("2020");
    expect(html).not.toContain("data-chart");
  });
});
