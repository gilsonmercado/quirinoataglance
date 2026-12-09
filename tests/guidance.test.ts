import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import DataTable from "../src/components/DataTable.astro";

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
    expect(nav.querySelectorAll("a")).toHaveLength(9);
  });
  it("script uses setAttribute for popover and has no manual Escape handling", () => {
    const s = src("src/components/SiteHeader.astro");
    expect(s).toMatch(/setAttribute\(\s*"popover"/);
    expect(s).not.toMatch(/\.popover\s*=/);
    expect(s).not.toMatch(/Escape/);
    expect(s).toMatch(/ResizeObserver/);
  });
});
