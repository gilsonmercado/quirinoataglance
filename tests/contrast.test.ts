import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

/*
 * WCAG 2.1 AA contrast for the semantic colour pairs, computed from src/styles/tokens.css itself.
 * The resolver understands var(), hex, `white`, and color-mix(in oklab, A p%, B), which is all the
 * token file uses, so a token edit that breaks contrast fails here.
 */
const css = readFileSync("src/styles/tokens.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(m[1], m[2].trim());

type Rgb = [number, number, number]; // linear sRGB, 0..1
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

function toOklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function resolve(value: string): Rgb {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) {
    const next = tokens.get(ref[1]);
    if (!next) throw new Error(`undefined token ${ref[1]}`);
    return resolve(next);
  }
  if (v === "white") return [1, 1, 1];
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => toLinear(parseInt(hex[1].slice(i, i + 2), 16) / 255)) as Rgb;
  const mix = v.match(/^color-mix\(in oklab,\s*(.+?)\s+(\d+(?:\.\d+)?)%\s*,\s*(.+)\)$/);
  if (mix) {
    const p = Number(mix[2]) / 100;
    const a = toOklab(resolve(mix[1]));
    const b = toOklab(resolve(mix[3]));
    return fromOklab(a.map((x, i) => x * p + b[i] * (1 - p)) as Rgb);
  }
  throw new Error(`cannot resolve colour: ${v}`);
}
const colour = (name: string) => resolve(`var(${name})`);
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export function ratio(fg: string, bg: string): number {
  const [a, b] = [luminance(colour(fg)), luminance(colour(bg))];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// PRINT_RATIOS=1 prints each computed ratio (used to document them in the token notes).
const report = (fg: string, bg: string) => {
  if (process.env.PRINT_RATIOS) console.log(`RATIO ${ratio(fg, bg).toFixed(2)} ${fg} on ${bg}`);
};
const TEXT = 4.5;
const UI = 3;
const surfaces = ["--color-bg", "--color-surface", "--color-surface-raised"];

describe("text contrast (4.5:1)", () => {
  const pairs: [string, string][] = [
    ...surfaces.flatMap((s) => [
      ["--color-text", s],
      ["--color-text-muted", s],
      ["--color-link", s],
      ["--color-accent-text", s],
    ] as [string, string][]),
    ["--color-text-muted", "--color-surface-sunken"],
    ["--color-text", "--color-surface-sunken"],
    ["--color-on-brand", "--color-brand"],
    ["--color-on-brand", "--color-brand-strong"],
    ["--color-on-brand", "--color-brand-hover"],
    ["--color-on-dark", "--color-dark"],
    ["--color-on-dark-muted", "--color-dark"],
    ["--color-on-hero", "--color-hero-start"],
    ["--color-on-hero", "--color-hero-end"],
    ["--color-on-hero-muted", "--color-hero-start"],
    ["--color-on-hero-muted", "--color-hero-end"],
    ["--color-link-hover", "--color-bg"],
    ["--on-brand", "--brand-strong"],
    ["--link", "--color-surface"],
    ["--link", "--color-bg"],
    ["--tile-people-fg", "--tile-people-bg"],
    ["--tile-land-fg", "--tile-land-bg"],
    ["--tile-economy-fg", "--tile-economy-bg"],
    ["--tile-towns-fg", "--tile-towns-bg"],
    ["--banner-fg", "--banner-bg"], // banner title, lede and breadcrumb links
    ["--color-link-hover", "--banner-bg"], // hovered breadcrumb
    ["--color-white", "--hero-overlay"], // hero text; overlay treated as opaque worst case
    ["--color-white", "--hero-fallback-bg"],
    ["--color-accent-600", "--color-bg"], // current tab text
    ["--color-primary-600", "--color-bg"], // green text on white (later tasks)
  ];
  for (const [fg, bg] of pairs) {
    it(`${fg} on ${bg}`, () => {
      report(fg, bg);
      expect(ratio(fg, bg)).toBeGreaterThanOrEqual(TEXT);
    });
  }
});

describe("UI component and graphic contrast (3:1)", () => {
  const pairs: [string, string][] = [
    ["--color-focus", "--color-bg"],
    ["--color-focus", "--color-surface"],
    ["--color-focus-on-dark", "--color-dark"],
    ["--color-focus-on-dark", "--color-hero-start"],
    ["--color-focus", "--banner-bg"],
    ["--color-border-control", "--color-bg"],
    ["--color-border-control", "--color-surface"],
    ["--color-brand", "--color-bg"],
    ["--color-primary-500", "--color-bg"], // green bars on white (later tasks)
    ["--color-accent-500", "--color-bg"], // orange bars and swatches on white
    ...["primary-600", "accent-400", "water-600", "gold-600", "neutral-500", "primary-800", "accent-700", "water-800"].map((n) => [`--color-${n}`, "--color-bg"] as [string, string]), // SplitBar swatches
    ...["accent-400", "accent-500", "accent-700", "accent-900", "primary-500", "primary-600", "primary-700", "primary-900", "water-500", "water-600", "water-700", "water-900", "neutral-600"].map((n) => [`--color-${n}`, "--color-bg"] as [string, string]), // TownMap shading steps and hatch line
    ...[1, 2, 3].map((n) => [`--chart-${n}`, "--color-bg"] as [string, string]),
    ...[1, 2, 3].map((n) => [`--chart-${n}`, "--color-surface-raised"] as [string, string]),
  ];
  for (const [fg, bg] of pairs) {
    it(`${fg} on ${bg}`, () => {
      report(fg, bg);
      expect(ratio(fg, bg)).toBeGreaterThanOrEqual(UI);
    });
  }
});

describe("orange theme tokens", () => {
  const accentStep = (name: string) => Number(tokens.get(name)?.match(/^var\(--color-accent-(\d+)\)$/)?.[1] ?? NaN);
  it("brand is in the orange (accent) family", () => {
    expect(accentStep("--color-brand")).not.toBeNaN();
    expect(accentStep("--color-brand-strong")).not.toBeNaN();
  });
  it("--brand, --brand-strong, --on-brand and --link alias the semantic colours", () => {
    for (const n of ["brand", "brand-strong", "on-brand", "link"]) expect(tokens.get(`--${n}`)).toBe(`var(--color-${n})`);
  });
  it("the page banner is orange (accent ramp), background and text", () => {
    expect(accentStep("--banner-bg")).not.toBeNaN();
    expect(accentStep("--banner-fg")).not.toBeNaN();
  });
  it("economy tile is distinct from brand-strong by at least one ramp step", () => {
    expect(tokens.get("--tile-economy-bg")).not.toBe(tokens.get("--brand-strong"));
    expect(Math.abs(accentStep("--tile-economy-bg") - accentStep("--color-brand-strong"))).toBeGreaterThanOrEqual(100);
  });
  it("gold ramp literals are the specified values", () => {
    const gold = ["#ffe896", "#ffcc70", "#efb14a", "#d69719", "#be7d00", "#a56500", "#8b4d00", "#713700", "#572100", "#3e0d00", "#240000"];
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].forEach((stop, i) => {
      expect(tokens.get(`--color-gold-${stop}`), `gold-${stop}`).toBe(gold[i]);
    });
  });
});

describe("map ramp", () => {
  it("every filled step is distinguishable from the white map surround or has an outline that is", () => {
    for (let n = 1; n <= 5; n++) {
      expect(ratio(`--map-outline-${n}`, `--map-step-${n}`), `outline ${n} on fill ${n}`).toBeGreaterThanOrEqual(UI);
    }
    expect(ratio("--color-text", "--map-pending")).toBeGreaterThanOrEqual(UI);
  });
  it("steps get darker from 1 to 5", () => {
    const lum = [1, 2, 3, 4, 5].map((n) => luminance(colour(`--map-step-${n}`)));
    for (let i = 1; i < lum.length; i++) expect(lum[i]).toBeLessThan(lum[i - 1]);
  });
  it("neighbouring steps differ by at least 1.3:1 (the legend and names carry the values)", () => {
    for (let n = 1; n < 5; n++) {
      expect(ratio(`--map-step-${n}`, `--map-step-${n + 1}`)).toBeGreaterThanOrEqual(1.3);
    }
  });
});

/*
 * TownMap shading, per the coordinator's ruling (Places tab, Task 3): four steps on white cannot all be 3:1 from each
 * other, so each step is >= 3:1 against white, steps are strictly ordered by darkness, neighbours differ by >= 1.3:1,
 * and the legend labels every range in words. Town names have a white halo, so they must read as ink on white.
 */
describe("TownMap shading steps", () => {
  const scales: Record<string, string[]> = {
    people: ["accent-400", "accent-500", "accent-700", "accent-900"],
    density: ["primary-500", "primary-600", "primary-700", "primary-900"],
    growth: ["water-500", "water-600", "water-700", "water-900"],
  };
  for (const [name, steps] of Object.entries(scales)) {
    it(`${name}: each step >= 3:1 on white, strictly darker, neighbours >= 1.3:1`, () => {
      const lum = steps.map((s) => luminance(colour(`--color-${s}`)));
      steps.forEach((s) => expect(ratio(`--color-${s}`, "--color-bg"), s).toBeGreaterThanOrEqual(UI));
      for (let i = 1; i < steps.length; i++) {
        expect(lum[i], `${steps[i]} darker than ${steps[i - 1]}`).toBeLessThan(lum[i - 1]);
        expect(ratio(`--color-${steps[i - 1]}`, `--color-${steps[i]}`), `${steps[i - 1]} vs ${steps[i]}`).toBeGreaterThanOrEqual(1.3);
      }
    });
  }
  it("town names (ink with a white halo) read on white, and the halo stands off every fill", () => {
    expect(ratio("--color-text", "--color-white")).toBeGreaterThanOrEqual(TEXT);
    for (const s of Object.values(scales).flat()) expect(ratio("--color-white", `--color-${s}`), s).toBeGreaterThanOrEqual(UI);
  });
});

describe("colour literals live only in tokens.css, and only from the palette", () => {
  const palette = new Set(
    [...css.matchAll(/--color-(?:primary|accent|water|neutral|gold)-\d+:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1].toLowerCase()),
  );
  it("defines the five 11-step ramps", () => {
    expect(palette.size).toBe(55);
    for (const ramp of ["primary", "accent", "water", "neutral", "gold"]) {
      for (const stop of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
        expect(tokens.has(`--color-${ramp}-${stop}`), `${ramp}-${stop}`).toBe(true);
      }
    }
  });
  it("tokens.css has no hex outside the palette ramps", () => {
    const hexes = [...css.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase());
    expect(hexes).toHaveLength(55);
    for (const h of hexes) expect(palette.has(h), h).toBe(true);
  });
  it("no other source file has a colour literal", () => {
    const files = [
      ...readdirSync("src", { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile() && /\.(astro|ts|css)$/.test(e.name) && e.name !== "tokens.css")
        .map((e) => `${e.parentPath}/${e.name}`),
    ];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(text, f).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch)\(/);
    }
  });
  it("the favicon uses palette colours only", () => {
    const svg = readFileSync("public/favicon.svg", "utf8");
    const hexes = [...svg.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase());
    expect(hexes.length).toBeGreaterThan(0);
    for (const h of hexes) expect(palette.has(h), h).toBe(true);
  });
  it("the logo mark names no government emblem and the favicon has no text", () => {
    expect(readFileSync("public/favicon.svg", "utf8")).not.toMatch(/<text|<image/);
  });
});
