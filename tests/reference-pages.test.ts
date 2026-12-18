import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { site } from "../src/config/site";
import { loadData } from "../src/lib/data";
import { loadHistory } from "../src/lib/history";
import { loadStories } from "../src/lib/stories";

const page = (dir: string, name: string) =>
  new JSDOM(readFileSync(`${dir}/${name}/index.html`, "utf8")).window.document;
const main = (d: Document) => d.querySelector("main")!.textContent ?? "";
const NAMES = ["about", "glossary", "sources", "contact", "plans-and-reports", "credits", "history"];

describe("all reference pages", () => {
  for (const n of NAMES) {
    it(`${n}: one h1, labelled h2 sections, no download, never "official"`, () => {
      const d = page("dist", n);
      expect(d.querySelectorAll("h1")).toHaveLength(1);
      for (const s of d.querySelectorAll("main section")) {
        const id = s.getAttribute("aria-labelledby");
        expect(id, n).toBeTruthy();
        expect(s.querySelector(`h2#${id}`), n).not.toBeNull();
      }
      expect(d.querySelectorAll("[download]")).toHaveLength(0);
      expect(main(d).toLowerCase()).not.toContain("official");
    });
  }
});

describe("About", () => {
  const d = page("dist", "about");
  it("says independent, uses the site disclaimer, links to Sources and Glossary", () => {
    expect(main(d)).toContain("independent");
    expect(main(d)).toContain(site.disclaimer);
    expect(main(d)).toContain("Data pending");
    expect(d.querySelector('main a[href="/sources"]')).not.toBeNull();
    expect(d.querySelector('main a[href="/glossary"]')).not.toBeNull();
  });
});

describe("Plans & Reports", () => {
  it("shows the exact empty state with no documents", () => {
    const d = page("dist-pending", "plans-and-reports");
    expect(main(d)).toContain("No documents published yet.");
    expect(d.querySelectorAll("main li")).toHaveLength(0);
  });
  it("lists documents as real links", () => {
    const d = page("dist-reference", "plans-and-reports");
    expect(main(d)).not.toContain("No documents published yet.");
    const a = d.querySelector('main a[href="https://example.org/first.pdf"]')!;
    expect(a.textContent).toBe("First Plan");
    expect(d.querySelector('main a[href="https://example.org/second"]')).not.toBeNull();
    expect(main(d)).toContain("2022");
  });
});

describe("Sources", () => {
  it("lists every source with a link, licence and the right figure count", () => {
    const d = page("dist-reference", "sources");
    const used = d.querySelector("#used")!;
    expect(used.querySelector('a[href="https://example.org/used"]')?.textContent).toBe("Used Source");
    expect(used.textContent).toContain("Used licence");
    expect(used.textContent).toMatch(/3 figures/);
    const unused = d.querySelector("#unused")!;
    expect(unused.querySelector('a[href="https://example.org/unused"]')).not.toBeNull();
    expect(unused.textContent).toContain("Unused licence");
    expect(unused.textContent).toContain("Not used for figures");
    expect(unused.textContent).not.toMatch(/\d+ figures?/);
  });
  it("has a Photo credits section listing every image row, or an empty-state sentence", () => {
    const sec = page("dist-reference", "sources").getElementById("photo-credits")!;
    expect(sec.querySelector("h2")?.textContent).toBe("Photo credits");
    expect(sec.textContent).toContain("Rice fields");
    expect(sec.textContent).toContain("A. Author");
    expect(sec.querySelector('a[href="https://creativecommons.org/licenses/by-sa/4.0/"]')?.textContent).toBe("CC BY-SA 4.0");
    expect(sec.querySelector('a[href="https://commons.wikimedia.org/wiki/File:Hero.jpg"]')?.textContent).toBe("Wikimedia Commons");
    const real = page("dist", "sources").getElementById("photo-credits")!;
    expect(real.textContent).not.toContain("No photos are used yet.");
  });
  it("lists every id in the real sources.csv except those used only by history.csv or stories.csv", () => {
    const d = page("dist", "sources");
    const historyOnly = new Set([...loadHistory("data").map((h) => h.source), ...loadStories("data").map((s) => s.source)]);
    const ds = loadData("data");
    for (const id of ds.observations.map((o) => o.source)) historyOnly.delete(id);
    expect(historyOnly.size).toBeGreaterThan(0);
    for (const s of ds.sources) {
      if (historyOnly.has(s.id)) expect(d.getElementById(s.id), s.id).toBeNull();
      else expect(d.getElementById(s.id), s.id).not.toBeNull();
    }
  });
  it("leaves out a source used only by history.csv and keeps a figures source", () => {
    const d = page("dist-reference", "sources");
    expect(d.getElementById("histonly")).toBeNull();
    expect(d.getElementById("used")).not.toBeNull();
    expect(main(d)).not.toContain("History Only Source");
  });
});

describe("Software credits", () => {
  it("names Leaflet, Chart.js, Pagefind and Astro with licence and link", () => {
    const d = page("dist", "credits");
    const sec = d.querySelector('section[aria-labelledby="credits-heading"]')!;
    expect(sec.querySelector("h2#credits-heading")?.textContent).toBe("Software credits");
    const want: [string, string, string][] = [
      ["Leaflet", "BSD-2-Clause", "https://leafletjs.com"],
      ["Chart.js", "MIT", "https://www.chartjs.org"],
      ["Pagefind", "MIT", "https://pagefind.app"],
      ["Astro", "MIT", "https://astro.build"],
    ];
    for (const [name, licence, url] of want) {
      const a = sec.querySelector(`a[href^="${url}"]`);
      expect(a?.textContent, name).toBe(name);
      expect(a!.closest("li")!.textContent, name).toContain(`Licence: ${licence}`);
    }
  });
});

describe("Credits", () => {
  it("holds the reuse terms, and Sources only links to it", () => {
    const t = main(page("dist", "credits")).replace(/\s+/g, " ");
    expect(t).toContain("CC BY 4.0");
    expect(t).toContain("The site's code is under the MIT licence.");
    expect(t).toContain("Software credits");
    const s = page("dist", "sources");
    expect(s.querySelector('main a[href="/credits"]')).not.toBeNull();
    expect(main(s)).not.toContain("Software credits");
    expect(main(s)).not.toContain("share and adapt them");
  });
});

describe("Contact", () => {
  it("shows the configured email, or the exact not-added sentence and no mailto when unset", () => {
    const d = page("dist", "contact");
    const email = site.contact?.email;
    if (email) {
      expect(d.querySelector(`a[href="mailto:${email}"]`)).not.toBeNull();
      expect(main(d)).not.toContain("Contact details have not been added yet.");
    } else if (site.contact?.formKey) {
      expect(main(d)).not.toContain("Contact details have not been added yet.");
      expect(d.querySelector('a[href^="mailto:"]')).toBeNull();
    } else {
      expect(main(d)).toContain("Contact details have not been added yet.");
      expect(d.querySelector('a[href^="mailto:"]')).toBeNull();
    }
  });

  it("shows the Report a mistake form only when a form key is set, sending visitors back to this site", () => {
    const d = page("dist", "contact");
    const form = d.querySelector("#report form");
    if (site.contact?.formKey) {
      expect(form?.getAttribute("action")).toBe("https://api.web3forms.com/submit");
      expect(form?.querySelector('input[name="redirect"]')?.getAttribute("value")).toBe(`${site.url}/contact/thanks/`);
    } else {
      expect(d.querySelector("form")).toBeNull();
    }
  });

  it("has a thank-you page that leads back home", () => {
    const d = page("dist", "contact/thanks");
    expect(d.querySelector(".page-banner h1")?.textContent).toBe("Thank you");
    expect(main(d)).toContain("Your report was sent");
    expect(d.querySelector('main a[href="/"]')).not.toBeNull();
  });
});

const NO_GLOSSARY_ON_PURPOSE = [
  "poverty_margin_low_pct", "poverty_margin_high_pct", "poverty_line_php",
  "farm_banana_t", "farm_cassava_t", "farm_coconut_t", "farm_mango_t", "farm_squash_fruit_t", "farm_gabi_t", "farm_mandarin_t", "farm_avocado_t",
  "livestock_swine_head", "livestock_carabao_head", "livestock_goat_head", "livestock_cattle_head", "livestock_chicken_head", "livestock_duck_head",
  "fish_aquaculture_t", "fish_municipal_t",
];

describe("Glossary", () => {
  it("has an anchored entry for every indicator glossary_id", () => {
    const d = page("dist", "glossary");
    const ds = loadData("data");
    // These indicators have no glossary entry on purpose: the glossary page has no room (its budget is 8 KB).
    // An id that is not in this list must have a glossary id.
    const noGlossary = new Set(NO_GLOSSARY_ON_PURPOSE);
    // A stale entry fails: each listed id must exist and must have an empty glossary_id.
    for (const id of NO_GLOSSARY_ON_PURPOSE) {
      const ind = ds.indicators.find((i) => i.id === id);
      expect(ind, `${id} is not in data/indicators.csv`).toBeDefined();
      expect(ind!.glossary_id, `${id} now has a glossary_id; remove it from the list`).toBe("");
    }
    for (const i of ds.indicators) if (!i.glossary_id) expect(noGlossary.has(i.id), `${i.id} has no glossary_id`).toBe(true);
    for (const id of new Set(ds.indicators.filter((i) => i.glossary_id).map((i) => i.glossary_id))) {
      expect(d.getElementById(id), id).not.toBeNull();
    }
  });
  it("is alphabetical by term and built from glossary.csv", () => {
    const d = page("dist-reference", "glossary");
    const terms = [...d.querySelectorAll("main dt")].map((t) => t.textContent?.trim());
    expect(terms).toEqual(["Aardvark term", "Annual growth", "Population"]);
    expect(d.getElementById("population")!.textContent).toContain("People living in a place.");
  });
});

describe("page CSS", () => {
  it("uses token variables only", () => {
    for (const n of NAMES) {
      const src = readFileSync(`src/pages/${n}.astro`, "utf8");
      const css = src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, n).not.toMatch(/minmax\(\s*[\d.]/);
      expect(css, n).not.toMatch(/\b\d+(px|rem|em)\b/);
      expect(css, n).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, n).not.toMatch(/:focus|outline/);
    }
  });
});

describe("page style patterns", () => {
  it("sources and plans-and-reports use the shared .entries card list, defined once in Base and not repeated per page", () => {
    expect(readFileSync("src/layouts/Base.astro", "utf8")).toContain(".entries li");
    for (const n of ["sources", "plans-and-reports"]) {
      const src = readFileSync(`src/pages/${n}.astro`, "utf8");
      expect(src, n).toContain('class="entries"');
      expect(src.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "", n).not.toContain(".entries");
    }
  });
  it("no page style block uses a bare section selector", () => {
    for (const n of NAMES) {
      const css = readFileSync(`src/pages/${n}.astro`, "utf8").match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
      expect(css, n).not.toMatch(/(^|[\s,}])section\b/);
    }
  });
});

describe("glossary term weight", () => {
  it("style block gives dt a font weight", () => {
    const css = readFileSync("src/pages/glossary.astro", "utf8").match(/<style[^>]*>([\s\S]*?)<\/style>/)![1];
    expect(css).toMatch(/\.entry dt\s*\{[^}]*font-weight:\s*(bold|\d{3}|var\()/);
  });
});

describe("section headings are unchanged by the page banner", () => {
  const want: Record<string, [string, string[]]> = {
    about: [`About ${site.name}`, ["What this site is for", "Data pending", "Good to know", "Where to look next"]],
    sources: ["Sources", ["Data sources", "Photo credits"]],
    credits: ["Credits", ["Using this site's content", "Software credits"]],
    glossary: ["Glossary", ["Terms"]],
    "plans-and-reports": ["Plans & Reports", ["Documents"]],
    contact: ["Contact", site.contact?.formKey ? ["Get in touch", "Report a mistake"] : ["Get in touch"]],
  };
  for (const [name, [title, sections]] of Object.entries(want)) {
    it(name, () => {
      const d = page("dist", name);
      expect(d.querySelector(".page-banner h1")?.textContent).toBe(title);
      expect([...d.querySelectorAll("main h2")].map((h) => h.textContent)).toEqual(sections);
    });
  }
});
