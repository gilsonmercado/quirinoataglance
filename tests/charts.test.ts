import { describe, expect, it } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { JSDOM } from "jsdom";
import LineSvg from "../src/components/charts/LineSvg.astro";
import BarList from "../src/components/charts/BarList.astro";
import SplitBar from "../src/components/charts/SplitBar.astro";
import Pyramid from "../src/components/charts/Pyramid.astro";

async function render(component: any, props: Record<string, unknown>) {
  const c = await AstroContainer.create();
  const html = await c.renderToString(component, { props });
  return { html, doc: new JSDOM(html).window.document };
}

describe("LineSvg", () => {
  const series = [
    { label: "Quirino", points: [{ x: 1990, y: 100 }, { x: 2000, y: 150 }, { x: 2020, y: 210 }] },
    { label: "Region", points: [{ x: 1990, y: 80 }, { x: 2020, y: 120 }] },
  ];
  it("draws aria-hidden svg, one path per series, dashed second, legend, end values", async () => {
    const { html, doc } = await render(LineSvg, { series, xLabels: [1990, 2020], label: "Pop" });
    expect(doc.querySelectorAll('svg[aria-hidden="true"]').length).toBe(1);
    const paths = doc.querySelectorAll("svg path");
    expect(paths.length).toBe(2);
    expect(paths[0].hasAttribute("stroke-dasharray")).toBe(false);
    expect(paths[1].hasAttribute("stroke-dasharray")).toBe(true);
    const legend = doc.querySelector(".legend")!.textContent!;
    expect(legend).toContain("Quirino");
    expect(legend).toContain("Region");
    expect(html).toContain("100");
    expect(html).toContain("210");
    expect(html).not.toContain("data-chart");
  });
  it("no legend for one series", async () => {
    const { doc } = await render(LineSvg, { series: [series[0]], xLabels: [1990, 2020], label: "Pop" });
    expect(doc.querySelector(".legend")).toBeNull();
  });
});

describe("BarList", () => {
  const items = [100, 50, 40, 30, 20].map((v, i) => ({ label: `T${i}`, value: v, display: `${v} people`, highlight: i === 1 }));
  it("renders rows, highlight, proportional widths", async () => {
    const { html, doc } = await render(BarList, { items, label: "Towns" });
    expect(doc.querySelectorAll("ol li").length).toBe(5);
    const lis = doc.querySelectorAll("li");
    expect(lis[1].classList.contains("is-highlight")).toBe(true);
    expect(lis[0].classList.contains("is-highlight")).toBe(false);
    expect(lis[0].querySelector(".bar")!.getAttribute("style")).toContain("width:100%");
    expect(lis[1].querySelector(".bar")!.getAttribute("style")).toContain("width:50%");
    expect(lis[0].querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(html).toContain("50 people");
    expect(html).not.toContain("data-chart");
  });
});

describe("SplitBar", () => {
  const parts = [{ label: "A", value: 1, display: "one" }, { label: "B", value: 1, display: "two" }, { label: "C", value: 1, display: "three" }];
  it("segment widths sum to 100 and list shows labels", async () => {
    const { html, doc } = await render(SplitBar, { parts, label: "Split" });
    const widths = [...doc.querySelectorAll(".bar .s")].map((e) => parseFloat(e.getAttribute("style")!.match(/width:([\d.]+)%/)![1]));
    expect(widths.length).toBe(3);
    expect(Math.abs(widths.reduce((a, b) => a + b, 0) - 100)).toBeLessThan(0.1);
    for (const t of ["A", "B", "C", "one", "two", "three"]) expect(doc.querySelector("ul")!.textContent).toContain(t);
    expect(html).not.toContain("data-chart");
  });
});

describe("Pyramid", () => {
  const bands = ["0-4", "5-9", "10-14", "15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79", "80-84", "85+"];
  const rows = bands.map((band, i) => ({ band, men: 100 - i, women: i === 3 ? 200 : 50 }));
  it("18 bars each side, oldest first, widths relative to the largest value", async () => {
    const { html, doc } = await render(Pyramid, { rows });
    expect(doc.querySelectorAll(".men .bar").length).toBe(18);
    expect(doc.querySelectorAll(".women .bar").length).toBe(18);
    expect(doc.querySelectorAll(".mid")[1].textContent).toBe("85+");
    expect(doc.querySelector(".pyramid")!.getAttribute("aria-hidden")).toBe("true");
    expect(html).toContain("Men");
    expect(html).toContain("Women");
    const first = doc.querySelectorAll(".men .bar")[17].getAttribute("style")!; // 0-4, men 100 of max 200
    expect(first).toContain("width:50%");
    expect(html).not.toContain("data-chart");
  });
});
