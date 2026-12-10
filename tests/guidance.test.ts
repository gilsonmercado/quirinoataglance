import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import DataTable from "../src/components/DataTable.astro";
import { site } from "../src/config/site";
import { buildNav, flatLinks } from "../src/lib/nav";
import { loadData } from "../src/lib/data";

const src = (p: string) => readFileSync(p, "utf8");
const dom = (file: string) => new JSDOM(readFileSync(file, "utf8")).window.document;

describe("respect-os-text-scale", () => {
  it("opts into OS text scaling on every built page head", () => {
    const home = dom("dist/index.html");
    expect(home.querySelector('head meta[name="text-scale"]')?.getAttribute("content")).toBe("scale");
  });
  it("never sets the root font size", () => {
    const css = [src("src/styles/tokens.css"), src("src/layouts/Base.astro")].join("\n");
    expect(css).not.toMatch(/(:root|html)\s*\{[^}]*font-size/);
  });
  it("sets no px font sizes anywhere in source", () => {
    for (const f of ["src/styles/tokens.css", "src/layouts/Base.astro", ...astroFiles("src")]) {
      expect(src(f), f).not.toMatch(/font-size:\s*[^;]*\dpx/);
    }
    expect(src("src/styles/tokens.css")).not.toMatch(/--text-[\w-]+:\s*[^;]*px/);
  });
  it("spaces are rem so padding scales with text", () => {
    expect(src("src/styles/tokens.css")).not.toMatch(/--space-\d+:\s*\d+px/);
  });
});

function astroFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".astro"))
    .map((e) => `${e.parentPath}/${e.name}`);
}

describe("sortable-table markup", () => {
  async function table() {
    const c = await AstroContainer.create();
    const html = await c.renderToString(DataTable, {
      props: {
        caption: "Pop",
        columns: [
          { key: "n", label: "Name" },
          { key: "v", label: "Value", numeric: true },
        ],
        rows: [{ n: "a", v: 1 }],
        sortable: true,
      },
    });
    return new JSDOM(html).window.document;
  }
  it("has no aria-sort=none and buttons use invoker commands", async () => {
    const d = await table();
    expect(d.querySelector('[aria-sort="none"]')).toBeNull();
    const btns = [...d.querySelectorAll("thead th[scope=col] > button")];
    expect(btns).toHaveLength(2);
    const id = d.querySelector("table")!.id;
    expect(id).toBeTruthy();
    for (const b of btns) {
      expect(b.getAttribute("type")).toBe("button");
      expect(b.getAttribute("aria-description")).toBe("Sortable");
      expect(b.getAttribute("command")).toBe("--sort");
      expect(b.getAttribute("commandfor")).toBe(id);
    }
  });
  it("declares column type on the th and has one status element outside the table", async () => {
    const d = await table();
    expect(d.querySelector("thead th:nth-child(2)")?.getAttribute("data-type")).toBe("number");
    const status = d.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status!.closest("table")).toBeNull();
    expect(d.querySelector("table [aria-live]")).toBeNull();
  });
  it("keeps caption, region name and tabindex", async () => {
    const d = await table();
    expect(d.querySelector("caption")?.textContent).toBe("Pop");
    const region = d.querySelector('[role="region"]')!;
    expect(region.getAttribute("tabindex")).toBe("0");
    expect(region.getAttribute("aria-labelledby") ?? region.getAttribute("aria-label")).toBeTruthy();
  });
  it("sticky headers use logical properties", () => {
    const css = src("src/components/DataTable.astro");
    expect(css).toMatch(/position:\s*sticky/);
    expect(css).toMatch(/inset-inline-start:\s*0/);
    expect(css).toMatch(/inset-block-start:\s*0/);
  });
});

describe("navbar", () => {
  const home = dom("dist/index.html");
  it("marks exactly the current page with aria-current", () => {
    const cur = [...home.querySelectorAll("nav a[aria-current]")];
    expect(cur).toHaveLength(1);
    expect(cur[0].getAttribute("aria-current")).toBe("page");
    expect(cur[0].getAttribute("href")).toBe("/");
    const bank = dom("dist/data-bank/index.html").querySelector("nav a[aria-current]");
    expect(bank?.getAttribute("href")).toBe("/data-bank");
  });
  it("uses a native popover toggle, no menu roles and no popover attribute without script", () => {
    const nav = home.querySelector("nav")!;
    const btn = nav.querySelector("button[popovertarget]")!;
    expect(btn.getAttribute("popovertarget")).toBe("site-menu");
    expect(btn.getAttribute("aria-controls")).toBe("site-menu");
    expect(btn.hasAttribute("aria-expanded")).toBe(false);
    const list = nav.querySelector("#site-menu")!;
    expect(list.hasAttribute("popover")).toBe(false);
    expect(btn.nextElementSibling).toBe(list);
    expect(nav.querySelector('[role="menu"],[role="menubar"],[role="menuitem"],[aria-haspopup]')).toBeNull();
  });
  const expected = [...flatLinks(buildNav(site.nav, loadData())).map((l) => l.href), site.searchHref, site.cta.href];
  it("every menu link is in the built header of every page checked", () => {
    for (const f of ["dist/index.html", "dist/data-bank/index.html", "dist/towns/aglipay/index.html", "dist/search/index.html", "dist/about/index.html"]) {
      const hrefs = [...dom(f).querySelectorAll("header nav a")].map((a) => a.getAttribute("href"));
      expect(hrefs, f).toEqual(expected);
    }
  });
  it("without script every group link is in the HTML and visible: details are open, nothing is hidden", () => {
    const nav = home.querySelector("nav")!;
    const groups = [...nav.querySelectorAll("details")];
    expect(groups.map((g) => g.querySelector("summary")?.textContent?.trim())).toEqual(["About", "Data", "Atlas", "Towns"]);
    for (const g of groups) {
      expect(g.hasAttribute("open")).toBe(true);
      expect(g.querySelectorAll("a").length).toBeGreaterThanOrEqual(2);
    }
    const hidden = [...nav.querySelectorAll("[hidden]")];
    expect(hidden).toHaveLength(1); // only the script-revealed Menu button
    expect(hidden[0].classList.contains("menu-button")).toBe(true);
  });
  it("marks the group trigger when a child is the current page, and only that group", () => {
    const town = dom("dist/towns/aglipay/index.html").querySelector("nav")!;
    const marked = [...town.querySelectorAll("summary[aria-current]")];
    expect(marked.map((m) => m.textContent?.trim())).toEqual(["Towns"]);
    expect(marked[0].getAttribute("aria-current")).toBe("true");
    const cur = [...town.querySelectorAll("a[aria-current]")];
    expect(cur.map((a) => a.getAttribute("href"))).toEqual(["/towns/aglipay"]);
    expect(cur[0].getAttribute("aria-current")).toBe("page");
    expect(home.querySelector("nav summary[aria-current]")).toBeNull();
  });
  it("a category page marks Data and exactly its own link", () => {
    const nav = dom("dist/data-bank/economic/index.html").querySelector("nav")!;
    expect([...nav.querySelectorAll("a[aria-current]")].map((a) => a.getAttribute("href"))).toEqual(["/data-bank/economic"]);
    expect(nav.querySelector("summary[aria-current]")?.textContent?.trim()).toBe("Data");
  });
  it("the Data Bank call to action is a brand button link and the search link is plain", () => {
    const cta = home.querySelector('nav a[href="/data-bank"].btn-cta')!;
    expect(cta.textContent?.trim()).toBe("Data Bank");
    const search = home.querySelector('nav a[href="/search"]')!;
    expect(search.classList.contains("btn-cta")).toBe(false);
    expect(search.textContent?.trim()).toBe("Search");
  });
  it("script uses setAttribute for popover and has no manual Escape handling", () => {
    const s = src("src/components/SiteHeader.astro");
    expect(s).toMatch(/setAttribute\(\s*"popover"/);
    expect(s).not.toMatch(/\.popover\s*=/);
    // The collapsed menu closes natively; Escape handling lives in nav-groups.ts, for the dropdowns only.
    expect(s).not.toMatch(/Escape/);
    expect(s).toMatch(/ResizeObserver/);
  });
  it("dropdown script handles Escape, outside click and focus leaving, and never touches the popover", () => {
    const s = src("src/scripts/nav-groups.ts");
    expect(s).toMatch(/Escape/);
    expect(s).toMatch(/focusout/);
    expect(s).toMatch(/pointerdown/);
    expect(s).not.toMatch(/popover/i);
  });
  it("header and logomark use tokens only", () => {
    for (const f of ["src/components/SiteHeader.astro", "src/components/LogoMark.astro"]) {
      expect(src(f), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});
